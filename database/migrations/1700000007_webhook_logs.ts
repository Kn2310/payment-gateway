import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class WebhookLogsSchema extends BaseSchema {
  protected tableName = 'webhook_logs'

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').primary()
      table.string('gateway', 50).notNullable()
      table.string('event_type', 100).notNullable()
      table.text('payload').notNullable()
      table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(this.now())
      table.index(['gateway', 'event_type'])
    })
  }

  public async down() {
    this.schema.dropTable(this.tableName)
  }
}