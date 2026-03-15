import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class extends BaseSchema {
  protected tableName = 'transactions'

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').primary()
      table.integer('client_id').unsigned().references('id').inTable('clients').notNullable()
      table.integer('gateway_id').unsigned().references('id').inTable('gateways').notNullable()
      table.string('external_id', 100).nullable().comment('ID returned by the gateway')
      table.enum('status', ['pending', 'paid', 'refunded', 'failed']).notNullable().defaultTo('pending')
      table.integer('amount').notNullable().comment('Total value in cents')
      table.string('card_last_numbers', 4).nullable()
      table.timestamps(true, true)
    })
  }

  public async down() {
    this.schema.dropTable(this.tableName)
  }
}
