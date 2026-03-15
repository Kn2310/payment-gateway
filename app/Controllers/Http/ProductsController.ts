import { HttpContextContract } from "@ioc:Adonis/Core/HttpContext";
import { schema, rules } from "@ioc:Adonis/Core/Validator";
import Product from "App/Models/Product";

export default class ProductsController {
  public async index({ response }: HttpContextContract) {
    const products = await Product.query()
      .where("is_active", true)
      .orderBy("name", "asc");
    return response.ok(products);
  }

  public async show({ params, response }: HttpContextContract) {
    const product = await Product.findOrFail(params.id);
    return response.ok(product);
  }

  public async store({ request, response }: HttpContextContract) {
    const createSchema = schema.create({
      name: schema.string({ trim: true }, [
        rules.minLength(2),
        rules.maxLength(150),
      ]),
      amount: schema.number([rules.unsigned(), rules.range(1, 99999999)]),
    });

    const data = await request.validate({ schema: createSchema });
    const product = await Product.create(data);
    return response.created(product);
  }

  public async update({ params, request, response }: HttpContextContract) {
    const product = await Product.findOrFail(params.id);

    const updateSchema = schema.create({
      name: schema.string.optional({ trim: true }, [
        rules.minLength(2),
        rules.maxLength(150),
      ]),
      amount: schema.number.optional([
        rules.unsigned(),
        rules.range(1, 99999999),
      ]),
      is_active: schema.boolean.optional(),
    });

    const data = await request.validate({ schema: updateSchema });
    product.merge(data);
    await product.save();
    return response.ok(product);
  }

  public async destroy({ params, response }: HttpContextContract) {
    const product = await Product.findOrFail(params.id);
    // Soft-delete: deactivate instead of removing from DB
    product.isActive = false;
    await product.save();
    return response.ok({ message: "Product deactivated successfully" });
  }
}
