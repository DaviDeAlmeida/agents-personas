import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types.js";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/modules/shared/interface/http/configure-app.js";

describe("API v1", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("answers GET /api/v1 with a hello world JSON message", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/application\/json/);
    expect(response.body).toEqual({ message: "Hello World" });
  });

  it("no longer serves GET / outside the /api/v1 prefix", async () => {
    const response = await request(app.getHttpServer()).get("/");

    expect(response.status).toBe(404);
  });

  it("answers an unknown route under /api/v1 with the default 404 JSON", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/x");

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ statusCode: 404 });
  });

  describe("CORS", () => {
    it("allows a preflight from the APP origin, including the Authorization header", async () => {
      const response = await request(app.getHttpServer())
        .options("/api/v1")
        .set("Origin", "http://localhost:5173")
        .set("Access-Control-Request-Method", "GET")
        .set("Access-Control-Request-Headers", "Authorization");

      expect(response.status).toBe(204);
      expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
      expect(response.headers["access-control-allow-headers"]).toMatch(/Authorization/i);
    });

    it("does not allow a preflight from any other origin", async () => {
      const response = await request(app.getHttpServer())
        .options("/api/v1")
        .set("Origin", "http://evil.test")
        .set("Access-Control-Request-Method", "GET")
        .set("Access-Control-Request-Headers", "Authorization");

      expect(response.headers["access-control-allow-origin"]).toBeUndefined();
    });
  });
});
