import User from "App/Models/User";

declare module "@ioc:Adonis/Addons/Auth" {
  /*
  |--------------------------------------------------------------------------
  | Providers
  |--------------------------------------------------------------------------
  | Informa ao TypeScript qual Model é usado como provider de usuário.
  */
  interface ProvidersList {
    user: {
      implementation: LucidProviderContract<typeof User>;
      config: LucidProviderConfig<typeof User>;
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Guards
  |--------------------------------------------------------------------------
  | Define o guard 'api' com OAT (Opaque Access Token).
  */
  interface GuardsList {
    api: {
      implementation: OATGuardContract<"user", "api">;
      config: OATGuardConfig<"user">;
    };
  }
}
