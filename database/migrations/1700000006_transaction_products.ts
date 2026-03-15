import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'transaction_products'

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').primary()
      table.integer('transaction_id').unsigned().references('id').inTable('transactions').onDelete('CASCADE').notNullable()
      table.integer('product_id').unsigned().references('id').inTable('products').notNullable()
      table.integer('quantity').unsigned().notNullable().defaultTo(1)
      table.integer('unit_amount').notNullable().comment('Unit price at time of purchase in cents')
      table.timestamps(true, true)
    })
  }

  public async down() {
    this.schema.dropTable(this.tableName)
  }
}
