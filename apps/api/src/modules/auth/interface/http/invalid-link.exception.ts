import { BadRequestException, HttpStatus } from "@nestjs/common";

/**
 * 400 for any refused single-use link (unknown, used, expired or of another purpose), without the
 * reason: `{ "statusCode": 400, "message": "Invalid or expired link" }` (005-confirm-account, RN03).
 */
export class InvalidLinkException extends BadRequestException {
  constructor() {
    super({ statusCode: HttpStatus.BAD_REQUEST, message: "Invalid or expired link" });
  }
}
