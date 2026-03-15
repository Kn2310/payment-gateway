import { test } from "@japa/runner";
import Database from "@ioc:Adonis/Lucid/Database";
import User, { UserRole } from "App/Models/User";
import Product from "App/Models/Product";

async function createUserAndLogin(client: any, role: UserRole) {
  const user = await User.create({
    name: `${role} User`,
    email: `${role.toLowerCase()}@test.com`,
    password: "Test@123456",
    role,
  });

  const loginRes = await client.post("/api/v1/login").json({
    email: user.email,
    password: "Test@123456",
  });

  return loginRes.body().token as string;
}

test.group("Products", (group) => {
  group.each.setup(async () => {
    await Database.beginGlobalTransaction();
    return () => Database.rollbackGlobalTransaction();
  });

  test("ADMIN can create a product", async ({ client, assert }) => {
    const token = await createUserAndLogin(client, UserRole.ADMIN);

    const response = await client
      .post("/api/v1/products")
      .header("Authorization", `Bearer ${token}`)
      .json({ name: "Test Product", amount: 4990 });

    response.assertStatus(201);
    assert.equal(response.body().name, "Test Product");
    assert.equal(response.body().amount, 4990);
  });

  test("FINANCE can create a product", async ({ client }) => {
    const token = await createUserAndLogin(client, UserRole.FINANCE);

    const response = await client
      .post("/api/v1/products")
      .header("Authorization", `Bearer ${token}`)
      .json({ name: "Finance Product", amount: 1990 });

    response.assertStatus(201);
  });

  test("USER cannot create a product", async ({ client }) => {
    const token = await createUserAndLogin(client, UserRole.USER);

    const response = await client
      .post("/api/v1/products")
      .header("Authorization", `Bearer ${token}`)
      .json({ name: "Unauthorized Product", amount: 100 });

    response.assertStatus(403);
  });

  test("any authenticated user can list products", async ({
    client,
    assert,
  }) => {
    await Product.createMany([
      { name: "Product A", amount: 1000, isActive: true },
      { name: "Product B", amount: 2000, isActive: true },
    ]);

    const token = await createUserAndLogin(client, UserRole.USER);
    const response = await client
      .get("/api/v1/products")
      .header("Authorization", `Bearer ${token}`);

    response.assertStatus(200);
    assert.isArray(response.body());
    assert.isAtLeast(response.body().length, 2);
  });

  test("should return 422 when amount is negative", async ({ client }) => {
    const token = await createUserAndLogin(client, UserRole.ADMIN);

    const response = await client
      .post("/api/v1/products")
      .header("Authorization", `Bearer ${token}`)
      .json({ name: "Bad Product", amount: -100 });

    response.assertStatus(422);
  });
});
