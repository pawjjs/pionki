import {
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Post,
    Redirect,
    Req,
    UseGuards,
} from '@nestjs/common';

import {JwtAuthGuard} from '../auth/jwt-auth.guard.js';
import type {AuthenticatedRequest} from '../auth/jwt-auth.guard.js';
import {RoomsService} from './rooms.service.js';
import {RoomDetailsDto} from './dto/room-details.dto.js';
import {RoomSummaryDto} from './dto/room-summary.dto.js';
import {RoomIdDto} from './dto/room-id.dto.js';

const GAME_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';


@UseGuards(JwtAuthGuard)
@Controller('rooms')
export class RoomsController {
    constructor(private readonly roomsService: RoomsService) {}

    @Get()


    getAvailableRooms(@Req() request: AuthenticatedRequest): RoomSummaryDto[] {
        return this.roomsService.getAvailableRooms(request.user.sub);
    }

    @Get('mine')
    getMyRoom(@Req() request: AuthenticatedRequest): RoomIdDto {
        return this.roomsService.getMyRoom(request.user.sub);
    }

    @Post()
    openRoom(@Req() request: AuthenticatedRequest): RoomDetailsDto {
        return this.roomsService.openRoom(request.user.sub);
    }

    @Post(':id/join')
    @HttpCode(HttpStatus.OK)
    joinRoom(
        @Param('id') id: string,
        @Req() request: AuthenticatedRequest,
    ): RoomDetailsDto {
        return this.roomsService.joinRoom(id, request.user.sub);
    }

    @Post(':id/leave')
    @HttpCode(HttpStatus.NO_CONTENT)
    leaveRoom(
        @Param('id') id: string,
        @Req() request: AuthenticatedRequest,
    ): void {
        this.roomsService.leaveRoom(id, request.user.sub);
    }

    @Post(':id/start')
    @Redirect(GAME_URL, HttpStatus.FOUND)

    startGame(
        @Param('id') id: string,
        @Req() request: AuthenticatedRequest,
    ): void {
        this.roomsService.startGame(id, request.user.sub);
    }
}
