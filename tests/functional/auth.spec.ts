import { test } from "@japa/runner";
import Database from "@ioc:Adonis/Lucid/Database";
import User, { UserRole } from "App/Models/User";

test.group("Auth — Login", (group) => {
  group.each.setup(async () => {
    await Database.beginGlobalTransaction();
    return () => Database.rollbackGlobalTransaction();
  });

  test("should login with valid credentials and return a token", async ({
    client,
    assert,
  }) => {
    await User.create({
      name: "Test Admin",
      email: "test.admin@test.com",
      password: "Test@123456",
      role: UserRole.ADMIN,
    });

    const response = await client.post("/api/v1/login").json({
      email: "test.admin@test.com",
      password: "Test@123456",
    });

    response.assertStatus(200);
    assert.exists(response.body().token);
    assert.equal(response.body().user.email, "test.admin@test.com");
  });

  test("should return 401 with invalid credentials", async ({ client }) => {
    const response = await client.post("/api/v1/login").json({
      email: "nobody@test.com",
      password: "WrongPass",
    });

    response.assertStatus(401);
  });

  test("should return 422 with invalid email format", async ({ client }) => {
    const response = await client.post("/api/v1/login").json({
      email: "not-an-email",
      password: "Test@123456",
    });

    response.assertStatus(422);
  });
});
