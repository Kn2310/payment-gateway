import { DateTime } from "luxon";
import {
  column,
  BaseModel,
  manyToMany,
  ManyToMany,
} from "@ioc:Adonis/Lucid/Orm";
import Transaction from './Transaction'

export default class Product extends BaseModel {
  @column({ isPrimary: true })
  public id: number;

  @column()
  public name: string;

  @column()
  public amount: number;

  @column()
  public isActive: boolean;

  @column.dateTime({ autoCreate: true })
  public createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  public updatedAt: DateTime;

    @manyToMany(() => Transaction, {
      pivotTable: 'transaction_products',
      pivotColumns: ['quantity', 'unit_amount'],
      pivotTimestamps: true,
    })
    public transactions: ManyToMany<typeof Transaction>
}
