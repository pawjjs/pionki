import {ApiProperty} from '@nestjs/swagger';

export class LoginUserDto {
    username!: string;
    password!: string;
}
