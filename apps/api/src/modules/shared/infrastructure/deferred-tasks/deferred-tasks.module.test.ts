import { Controller, Module, Post, Res, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types.js";
import { DeferredTasks } from "../../domain/deferred-tasks.js";
import { ManualDeferredTasks } from "../../testing/manual-deferred-tasks.js";
import { DeferredTasksModule } from "./deferred-tasks.module.js";
import { ImmediateDeferredTasks } from "./immediate-deferred-tasks.js";

const events: { name: string; responseEnded: boolean }[] = [];

@Controller("deferred-probe")
class DeferredProbeController {
  constructor(private readonly deferredTasks: DeferredTasks) {}

  @Post("ok")
  ok(@Res({ passthrough: true }) response: { writableEnded: boolean }): { accepted: true } {
    this.deferredTasks.schedule("probe", () => {
      events.push({ name: "probe", responseEnded: response.writableEnded });
    });
    return { accepted: true };
  }

  @Post("failing")
  failing(): { accepted: true } {
    this.deferredTasks.schedule("failing-probe", () => Promise.reject(new Error("boom")));
    return { accepted: true };
  }
}

/** A feature module that does not import DeferredTasksModule: it relies on it being global. */
@Module({ controllers: [DeferredProbeController] })
class ProbeModule {}

async function createApp(override?: DeferredTasks) {
  const builder = Test.createTestingModule({ imports: [DeferredTasksModule, ProbeModule] });
  if (override) builder.overrideProvider(DeferredTasks).useValue(override);
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  await app.init();
  return { app, deferredTasks: app.get(DeferredTasks) };
}

describe("DeferredTasksModule", () => {
  beforeEach(() => {
    events.length = 0;
  });

  describe("with the real implementation", () => {
    let app: INestApplication<App>;
    let deferredTasks: DeferredTasks;

    beforeAll(async () => {
      ({ app, deferredTasks } = await createApp());
    });

    afterAll(async () => {
      await app.close();
    });

    it("is available to any module as ImmediateDeferredTasks", () => {
      expect(deferredTasks).toBeInstanceOf(ImmediateDeferredTasks);
    });

    it("runs the task after the response has been sent", async () => {
      const response = await request(app.getHttpServer()).post("/deferred-probe/ok");
      await deferredTasks.settle();

      expect(response.status).toBe(201);
      expect(events).toEqual([{ name: "probe", responseEnded: true }]);
    });

    it("answers normally when the deferred task fails", async () => {
      const response = await request(app.getHttpServer()).post("/deferred-probe/failing");
      await deferredTasks.settle();

      expect(response.status).toBe(201);
      expect(response.body).toEqual({ accepted: true });
    });
  });

  describe("replaced by ManualDeferredTasks", () => {
    it("lets the test assert on the response before running the tasks", async () => {
      const manual = new ManualDeferredTasks();
      const { app } = await createApp(manual);

      const response = await request(app.getHttpServer()).post("/deferred-probe/ok");

      expect(response.status).toBe(201);
      expect(events).toEqual([]);
      expect(manual.pendingCount).toBe(1);

      await manual.settle();
      expect(events).toEqual([{ name: "probe", responseEnded: true }]);
      await app.close();
    });
  });
});
