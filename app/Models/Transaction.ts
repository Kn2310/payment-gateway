import { DateTime } from "luxon";
import {
  column,
  BaseModel,
  belongsTo,
  BelongsTo,
  manyToMany,
  ManyToMany,
} from "@ioc:Adonis/Lucid/Orm";
import Client from "./Client";
import Gateway from "./Gateway";
import Product from "./Product";

export enum TransactionStatus {
  PENDING = "pending",
  PAID = "paid",
  REFUNDED = "refunded",
  FAILED = "failed",
}

export default class Transaction extends BaseModel {
  @column({ isPrimary: true })
  public id: number;

  @column()
  public clientId: number;

  @column()
  public gatewayId: number;

  @column()
  public externalId: string | null;

  @column()
  public status: TransactionStatus;

  @column()
  public amount: number;

  @column()
  public cardLastNumbers: string | null;

  @column.dateTime({ autoCreate: true })
  public createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  public updatedAt: DateTime;

  @belongsTo(() => Client)
  public client: BelongsTo<typeof Client>;

  @belongsTo(() => Gateway)
  public gateway: BelongsTo<typeof Gateway>;

  @manyToMany(() => Product, {
    pivotTable: "transaction_products",
    pivotColumns: ["quantity", "unit_amount"],
    pivotTimestamps: true,
  })
  public products: ManyToMany<typeof Product>;
}
