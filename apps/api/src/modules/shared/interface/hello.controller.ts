import { Controller, Get } from "@nestjs/common";
import { Public } from "./http/public.decorator.js";

export interface HelloResponse {
  message: string;
}

@Controller()
export class HelloController {
  @Public()
  @Get()
  getHello(): HelloResponse {
    return { message: "Hello World" };
  }
}
