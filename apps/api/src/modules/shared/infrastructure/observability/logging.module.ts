import { Module } from "@nestjs/common";
import { LoggerModule } from "nestjs-pino";

/**
 * Structured JSON logs (pino). Every HTTP request is logged once on completion.
 * The OpenTelemetry pino instrumentation adds trace_id/span_id and sends the records to Loki.
 */
@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? "info",
      },
    }),
  ],
})
export class LoggingModule {}
