import { HttpContextContract } from "@ioc:Adonis/Core/HttpContext";
import { UserRole } from "App/Models/User";

/**
 * RoleMiddleware
 *
 * Verifica se o usuário autenticado possui um dos roles permitidos.
 * Deve sempre ser usado APÓS o middleware 'auth'.
 */
export default class RoleMiddleware {
  public async handle(
    { auth, response }: HttpContextContract,
    next: () => Promise<void>,
    allowedRoles: string[],
  ) {
    const user = auth.use("api").user!;

    // ADMIN tem acesso irrestrito
    if (user.role === UserRole.ADMIN) {
      return next();
    }

    if (!allowedRoles.includes(user.role)) {
      return response.forbidden({
        message: "You do not have permission to perform this action",
      });
    }

    return next();
  }
}
