import type { IncomingMessage } from 'node:http';
import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { WebSocket, WebSocketServer as WsServer } from 'ws';
import { GameService } from './game.service.js';
import { TokenService } from '../auth/token.service.js';

interface JoinGamePayload {
  gameId: string;
}

interface RollDicePayload {
  gameId: string;
}

interface BuyDecisionPayload {
  gameId: string;
  wantsToBuy: boolean;
}

interface PrisonDecisionPayload {
  gameId: string;
  action: string;
}

@WebSocketGateway()
export class GameGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: WsServer;

  private readonly clientNicknames = new Map<WebSocket, string>();
  private readonly gameRooms = new Map<string, Set<WebSocket>>();
  private readonly clientRooms = new Map<WebSocket, Set<string>>();

  constructor(
    private readonly gameService: GameService,
    private readonly tokenService: TokenService,
  ) {}

  handleConnection(client: WebSocket, request: IncomingMessage): void {
    const rawToken = this.extractToken(request);
    if (!rawToken) {
      this.sendToClient(client, 'error', { message: 'Missing bearer token' });
      client.close(4001, 'Missing bearer token');
      return;
    }

    const jwtString = rawToken.startsWith('Bearer ')
      ? rawToken.slice('Bearer '.length).trim()
      : rawToken;

    try {
      const tokenPayload = this.tokenService.verifyToken(jwtString);
      const nickname = tokenPayload.sub;
      this.clientNicknames.set(client, nickname);
      this.clientRooms.set(client, new Set());

      console.log(`Klient połączony: ${nickname}`);
    } catch {
      this.sendToClient(client, 'error', { message: 'Invalid or expired token' });
      console.log('Nieudany auth socketu');
      client.close(4001, 'Invalid or expired token');
    }
  }

  handleDisconnect(client: WebSocket): void {
    const nickname = this.clientNicknames.get(client);
    this.clientNicknames.delete(client);

    const rooms = this.clientRooms.get(client);
    if (rooms) {
      for (const roomName of rooms) {
        const roomMembers = this.gameRooms.get(roomName);
        if (roomMembers) {
          roomMembers.delete(client);
          if (roomMembers.size === 0) {
            this.gameRooms.delete(roomName);
          }
        }
      }
      this.clientRooms.delete(client);
    }

    console.log(`Klient rozłączony: ${nickname ?? 'nieznany'}`);
  }

  @SubscribeMessage('join_game')
  handleJoinGame(
    @ConnectedSocket() client: WebSocket,
    @MessageBody() payload: JoinGamePayload,
  ): void {
    this.joinRoom(client, payload.gameId);

    try {
      const response = this.gameService.getGameState(payload.gameId);
      this.sendToClient(client, 'game_state', response);
    } catch (error) {
      this.sendError(client, error);
    }
  }

  @SubscribeMessage('roll_dice')
  handleRollDice(
    @ConnectedSocket() client: WebSocket,
    @MessageBody() payload: RollDicePayload,
  ): void {
    try {
      const response = this.gameService.rollDice(
        payload.gameId,
        this.getNickname(client),
      );
      this.broadcastToRoom(payload.gameId, 'game_state', response);
    } catch (error) {
      this.sendError(client, error);
    }
  }

  @SubscribeMessage('buy_decision')
  handleBuyDecision(
    @ConnectedSocket() client: WebSocket,
    @MessageBody() payload: BuyDecisionPayload,
  ): void {
    try {
      const response = this.gameService.buyDecision(
        payload.gameId,
        this.getNickname(client),
        payload.wantsToBuy,
      );
      this.broadcastToRoom(payload.gameId, 'game_state', response);
    } catch (error) {
      this.sendError(client, error);
    }
  }

  @SubscribeMessage('prison_decision')
  handlePrisonDecision(
    @ConnectedSocket() client: WebSocket,
    @MessageBody() payload: PrisonDecisionPayload,
  ): void {
    try {
      const response = this.gameService.prisonDecision(
        payload.gameId,
        this.getNickname(client),
        payload.action,
      );
      this.broadcastToRoom(payload.gameId, 'game_state', response);
    } catch (error) {
      this.sendError(client, error);
    }
  }

  private extractToken(request: IncomingMessage): string | null {
    if (request.url) {
      const url = new URL(request.url, 'http://localhost');
      const queryToken = url.searchParams.get('token');
      if (queryToken) {
        return queryToken;
      }
    }

    const authHeader = request.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.length > 0) {
      return authHeader;
    }

    return null;
  }

  private joinRoom(client: WebSocket, gameId: string): void {
    const roomName = `game:${gameId}`;
    let roomMembers = this.gameRooms.get(roomName);
    if (!roomMembers) {
      roomMembers = new Set();
      this.gameRooms.set(roomName, roomMembers);
    }
    roomMembers.add(client);

    let rooms = this.clientRooms.get(client);
    if (!rooms) {
      rooms = new Set();
      this.clientRooms.set(client, rooms);
    }
    rooms.add(roomName);
  }

  private broadcastToRoom(gameId: string, event: string, data: unknown): void {
    const roomMembers = this.gameRooms.get(`game:${gameId}`);
    if (!roomMembers) {
      return;
    }
    for (const member of roomMembers) {
      this.sendToClient(member, event, data);
    }
  }

  private sendToClient(client: WebSocket, event: string, data: unknown): void {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify({ event, data }));
    }
  }

  private sendError(client: WebSocket, error: unknown): void {
    const message = error instanceof Error ? error.message : 'Unexpected error';
    this.sendToClient(client, 'error', { message });
  }

  private getNickname(client: WebSocket): string {
    const nickname = this.clientNicknames.get(client);
    if (!nickname) {
      throw new Error('Unauthorized client');
    }
    return nickname;
  }
}
