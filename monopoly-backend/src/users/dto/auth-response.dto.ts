export class RegisterResponseDto {
    username!: string;
}

export class AccessTokenResponseDto {
    accessToken!: string;
}

export class CurrentUserDto {

    sub!: number;
    username!: string;
    iat!: number;
    exp!: number;
}
