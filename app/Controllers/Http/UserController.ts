import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import { schema, rules } from '@ioc:Adonis/Core/Validator'
import User, { UserRole } from 'App/Models/User'

export default class UsersController {
  public async index({ response }: HttpContextContract) {
    const users = await User.query().select(['id', 'name', 'email', 'role', 'created_at'])
    return response.ok(users)
  }

  public async show({ params, response }: HttpContextContract) {
    const user = await User.query()
      .select(['id', 'name', 'email', 'role', 'created_at'])
      .where('id', params.id)
      .firstOrFail()
    return response.ok(user)
  }

  public async store({ request, response }: HttpContextContract) {
    const createSchema = schema.create({
      name: schema.string({ trim: true }, [rules.minLength(2), rules.maxLength(100)]),
      email: schema.string({ trim: true }, [
        rules.email(),
        rules.unique({ table: 'users', column: 'email' }),
      ]),
      password: schema.string({}, [rules.minLength(8)]),
      role: schema.enum(Object.values(UserRole)),
    })

    const data = await request.validate({ schema: createSchema })
    const user = await User.create(data)

    return response.created({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    })
  }

  public async update({ params, request, response }: HttpContextContract) {
    const user = await User.findOrFail(params.id)

    const updateSchema = schema.create({
      name: schema.string.optional({ trim: true }, [rules.minLength(2), rules.maxLength(100)]),
      email: schema.string.optional({ trim: true }, [
        rules.email(),
        rules.unique({ table: 'users', column: 'email', whereNot: { id: params.id } }),
      ]),
      password: schema.string.optional({}, [rules.minLength(8)]),
      role: schema.enum.optional(Object.values(UserRole)),
    })

    const data = await request.validate({ schema: updateSchema })
    user.merge(data)
    await user.save()

    return response.ok({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    })
  }

  public async destroy({ params, auth, response }: HttpContextContract) {
    const user = await User.findOrFail(params.id)

    if (user.id === auth.user!.id) {
      return response.badRequest({ message: 'You cannot delete your own account' })
    }

    await user.delete()
    return response.ok({ message: 'User deleted successfully' })
  }
}