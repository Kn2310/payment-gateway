import Route from "@ioc:Adonis/Core/Route";

/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/
Route.group(() => {
  // Auth
  Route.post("/login", "AuthController.login");

  // Purchase — public endpoint
  Route.post("/purchase", "TransactionsController.purchase");

  // ── Webhooks ─────────────────────────────────────────────────────────────
  // Must be public (gateways cannot authenticate with our tokens).
  // Each endpoint validates the gateway's own HMAC signature internally.
  Route.group(() => {
    Route.post("/stripe", "WebhooksController.stripe");
    Route.post("/mercadopago", "WebhooksController.mercadopago");
  }).prefix("/webhooks");
}).prefix("/api/v1");

/*
|--------------------------------------------------------------------------
| Authenticated Routes
|--------------------------------------------------------------------------
*/
Route.group(() => {
  // Auth
  Route.post("/logout", "AuthController.logout");
  Route.get("/me", "AuthController.me");

  // ── Gateways — ADMIN only ─────────────────────────────────────────────────
  Route.group(() => {
    Route.get("/", "GatewaysController.index");
    Route.patch("/:id/toggle", "GatewaysController.toggleActive");
    Route.patch("/:id/priority", "GatewaysController.updatePriority");
  })
    .prefix("/gateways")
    .middleware("role:ADMIN");

  // ── Users — ADMIN or MANAGER ──────────────────────────────────────────────
  Route.group(() => {
    Route.get("/", "UsersController.index");
    Route.get("/:id", "UsersController.show");
    Route.post("/", "UsersController.store");
    Route.put("/:id", "UsersController.update");
    Route.delete("/:id", "UsersController.destroy");
  })
    .prefix("/users")
    .middleware("role:ADMIN,MANAGER");

  // ── Products ──────────────────────────────────────────────────────────────
  Route.group(() => {
    Route.get("/", "ProductsController.index");
    Route.get("/:id", "ProductsController.show");
    Route.post("/", "ProductsController.store").middleware(
      "role:ADMIN,MANAGER,FINANCE",
    );
    Route.put("/:id", "ProductsController.update").middleware(
      "role:ADMIN,MANAGER,FINANCE",
    );
    Route.delete("/:id", "ProductsController.destroy").middleware(
      "role:ADMIN,MANAGER,FINANCE",
    );
  }).prefix("/products");

  // ── Clients ───────────────────────────────────────────────────────────────
  Route.group(() => {
    Route.get("/", "ClientsController.index");
    Route.get("/:id", "ClientsController.show");
  }).prefix("/clients");

  // ── Transactions ──────────────────────────────────────────────────────────
  Route.group(() => {
    Route.get("/", "TransactionsController.index");
    Route.get("/:id", "TransactionsController.show");
    Route.post("/:id/refund", "TransactionsController.refund").middleware(
      "role:ADMIN,FINANCE",
    );
  }).prefix("/transactions");
})
  .prefix("/api/v1")
  .middleware("auth");
