import { test } from "@japa/runner";
import Database from "@ioc:Adonis/Lucid/Database";
import User, { UserRole } from "App/Models/User";
import Gateway from "App/Models/Gateway";
import Client from "App/Models/Client";
import Transaction, { TransactionStatus } from "App/Models/Transaction";

async function createUserAndLogin(client: any, role: UserRole) {
  const user = await User.create({
    name: `${role} User`,
    email: `${role.toLowerCase()}+${Date.now()}@test.com`,
    password: "Test@123456",
    role,
  });
  const res = await client
    .post("/api/v1/login")
    .json({ email: user.email, password: "Test@123456" });
  return res.body().token as string;
}

test.group("Transactions", (group) => {
  group.each.setup(async () => {
    await Database.beginGlobalTransaction();
    return () => Database.rollbackGlobalTransaction();
  });

  test("ADMIN can list all transactions", async ({ client, assert }) => {
    const token = await createUserAndLogin(client, UserRole.ADMIN);

    const response = await client
      .get("/api/v1/transactions")
      .header("Authorization", `Bearer ${token}`);

    response.assertStatus(200);
    assert.isArray(response.body());
  });

  test("USER cannot access refund endpoint", async ({ client }) => {
    const token = await createUserAndLogin(client, UserRole.USER);

    // Using fake id is ok, role check happens first
    const response = await client
      .post("/api/v1/transactions/999/refund")
      .header("Authorization", `Bearer ${token}`);

    response.assertStatus(403);
  });

  test("FINANCE can access refund endpoint", async ({ client, assert }) => {
    // Create necessary data
    const gateway = await Gateway.create({
      name: "GW1",
      slug: "gateway1",
      isActive: true,
      priority: 1,
    });
    const buyer = await Client.create({
      name: "Buyer",
      email: "buyer@test.com",
    });
    const transaction = await Transaction.create({
      clientId: buyer.id,
      gatewayId: gateway.id,
      externalId: "ext-refund-test",
      status: TransactionStatus.PAID,
      amount: 5000,
      cardLastNumbers: "6063",
    });

    const token = await createUserAndLogin(client, UserRole.FINANCE);

    // This will fail at the gateway level (not mocked), but should not return 403
    const response = await client
      .post(`/api/v1/transactions/${transaction.id}/refund`)
      .header("Authorization", `Bearer ${token}`);

    // 403 would mean role denied — anything else means it passed the role check
    assert.notEqual(response.status(), 403);
  });
});
