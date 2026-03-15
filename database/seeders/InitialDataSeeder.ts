import BaseSeeder from '@ioc:Adonis/Lucid/Seeder'
import User, { UserRole } from 'App/Models/User'
import Gateway from 'App/Models/Gateway'
import Product from 'App/Models/Product'

export default class InitialDataSeeder extends BaseSeeder {
  public async run() {
    // ── Gateways (Stripe first, MercadoPago as fallback) ─────────────────────
    await Gateway.updateOrCreateMany('slug', [
      {
        name: 'Stripe',
        slug: 'stripe',
        isActive: true,
        priority: 1,
      },
      {
        name: 'MercadoPago',
        slug: 'mercadopago',
        isActive: true,
        priority: 2,
      },
    ])

    // ── Users ─────────────────────────────────────────────────────────────────
    await User.updateOrCreateMany('email', [
      {
        name: 'Admin User',
        email: 'admin@payment.com',
        password: 'Admin@123456',
        role: UserRole.ADMIN,
      },
      {
        name: 'Manager User',
        email: 'manager@payment.com',
        password: 'Manager@123456',
        role: UserRole.MANAGER,
      },
      {
        name: 'Finance User',
        email: 'finance@payment.com',
        password: 'Finance@123456',
        role: UserRole.FINANCE,
      },
      {
        name: 'Regular User',
        email: 'user@payment.com',
        password: 'User@123456',
        role: UserRole.USER,
      },
    ])

    // ── Products ──────────────────────────────────────────────────────────────
    await Product.updateOrCreateMany('name', [
      { name: 'Basic Plan',      amount: 2990,  isActive: true },
      { name: 'Pro Plan',        amount: 9990,  isActive: true },
      { name: 'Enterprise Plan', amount: 29990, isActive: true },
    ])

    console.log('✅ Seed completed — Stripe (priority 1) + MercadoPago (priority 2)')
  }
}