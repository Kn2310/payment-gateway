import { HttpContextContract } from "@ioc:Adonis/Core/HttpContext";

/**
 * Usage in routes:
 *   .middleware('auth')
 */
export default class Auth {
  public async handle(
    { auth, response }: HttpContextContract,
    next: () => Promise<void>,
  ) {
    try {
      await auth.authenticate();
    } catch (error) {
      return response.unauthorized({
        message: "Unauthorized. Please log in.",
      });
    }

    return next();
  }
}
