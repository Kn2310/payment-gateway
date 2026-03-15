import { DateTime } from "luxon";
import { column, BaseModel } from "@ioc:Adonis/Lucid/Orm";

export default class WebhookLog extends BaseModel {
  @column({ isPrimary: true })
  public id: number;

  @column()
  public gateway: string; // 'stripe' | 'mercadopago'

  @column()
  public eventType: string; // e.g. 'payment_intent.succeeded'

  @column()
  public payload: string; // raw JSON stringified body

  @column.dateTime({ autoCreate: true })
  public createdAt: DateTime;
}
