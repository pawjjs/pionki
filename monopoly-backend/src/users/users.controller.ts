import {Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards} from '@nestjs/common';

import {UsersService} from "./users.service.js";
import {RegisterUserDto} from "./dto/register-user.dto.js";
import {LoginUserDto} from "./dto/login-user.dto.js";
import {AccessTokenResponseDto, CurrentUserDto, RegisterResponseDto} from "./dto/auth-response.dto.js";
import {JwtAuthGuard} from "../auth/jwt-auth.guard.js";
import type {AuthenticatedRequest} from "../auth/jwt-auth.guard.js";


@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Post('register')
    async register(@Body() dto: RegisterUserDto) {
        const user = await this.usersService.registerUser(dto);

        return {
            username: user.username,
        };
    }

    @Post('login')
    @HttpCode(HttpStatus.OK)
    async login(@Body() dto: LoginUserDto) {
        return this.usersService.login(dto);
    }

    @Get('me')
    @UseGuards(JwtAuthGuard)
    me(@Req() request: AuthenticatedRequest) {
        return request.user;
    }
}
