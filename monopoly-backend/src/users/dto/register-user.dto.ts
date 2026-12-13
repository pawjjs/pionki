import {ApiProperty} from '@nestjs/swagger';

export class RegisterUserDto {
    username!: string;
    password!: string;
}
