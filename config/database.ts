import Env from "@ioc:Adonis/Core/Env";
import Application from "@ioc:Adonis/Core/Application";
import { DatabaseConfig } from "@ioc:Adonis/Lucid/Database";

const databaseConfig: DatabaseConfig = {
  connection: Env.get("DB_CONNECTION", "mysql"),

  connections: {
    mysql: {
      client: "mysql2",
      connection: {
        host: Env.get("MYSQL_HOST", "127.0.0.1"),
        port: Env.get(
          "MYSQL_PORT",
          Env.get("NODE_ENV") === "test" ? 3307 : 3306,
        ),
        user: Env.get("MYSQL_USER", "root"),
        password: Env.get("MYSQL_PASSWORD", ""),
        database: Env.get(
          "MYSQL_DB_NAME",
          Env.get("NODE_ENV") === "test"
            ? "payment_gateway_test"
            : "payment_gateway",
        ),
      },
      migrations: {
        naturalSort: true,
        // Application.makePath resolve o path absoluto a partir da raiz do projeto
        paths: [Application.makePath("database/migrations")],
      },
      seeders: {
        paths: [Application.makePath("database/seeders")],
      },
      healthCheck: false,
      debug: false,
    },
  },
};

export default databaseConfig;
