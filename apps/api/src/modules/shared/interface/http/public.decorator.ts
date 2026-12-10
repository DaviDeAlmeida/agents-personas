import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "isPublic";

/**
 * Marks a controller or handler as public: the global Bearer guard lets every request
 * through, with or without a token. Every other endpoint is private (ADR 0001, rule 4).
 */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);
