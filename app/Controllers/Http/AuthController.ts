import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import { schema, rules } from '@ioc:Adonis/Core/Validator'
import Logger from '@ioc:Adonis/Core/Logger'

/**
 * AuthController
 *
 * Routes:
 *   POST  /api/v1/login   — pública
 *   POST  /api/v1/logout  — requer auth
 *   GET   /api/v1/me      — requer auth
 *
 */
export default class AuthController {
  public async login({ request, auth, response }: HttpContextContract) {
    const loginSchema = schema.create({
      email: schema.string({ trim: true }, [rules.email()]),
      password: schema.string({}, [rules.minLength(6)]),
    })

    try {
      const { email, password } = await request.validate({ schema: loginSchema })

      const token = await auth.use('api').attempt(email, password, {
        expiresIn: '7days',
      })

      const user = auth.use('api').user!

      Logger.info(`User logged in: ${user.email} (ID: ${user.id})`)

      return response.ok({
        message: 'Login successful',
        token: token.token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      })
    } catch (error) {
      if (
        error.code === 'E_INVALID_AUTH_UID' ||
        error.code === 'E_INVALID_AUTH_PASSWORD'
      ) {
        Logger.warn(`Failed login attempt for: ${request.input('email')}`)
        return response.unauthorized({ message: 'Invalid email or password' })
      }

      Logger.error(`Login error: ${error.message}`)
      return response.internalServerError({ message: 'An error occurred during login' })
    }
  }

  public async logout({ auth, response }: HttpContextContract) {
    try {
      const user = auth.use('api').user!

      await auth.use('api').revoke()

      Logger.info(`User logged out: ${user.email} (ID: ${user.id})`)

      return response.ok({ message: 'Logged out successfully' })
    } catch (error) {
      Logger.error(`Logout error: ${error.message}`)
      return response.internalServerError({ message: 'An error occurred during logout' })
    }
  }

  public async me({ auth, response }: HttpContextContract) {
    const user = auth.use('api').user!

    return response.ok({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    })
  }
}