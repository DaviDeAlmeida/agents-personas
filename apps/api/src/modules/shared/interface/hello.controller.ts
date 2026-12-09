import { Controller, Get } from "@nestjs/common";

export interface HelloResponse {
  message: string;
}

@Controller()
export class HelloController {
  @Get()
  getHello(): HelloResponse {
    return { message: "Hello World" };
  }
}
