-- Garante que o banco de teste existe ao iniciar o container
CREATE DATABASE IF NOT EXISTS `payment_gateway_test`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Concede permissões ao usuário da aplicação
GRANT ALL PRIVILEGES ON `payment_gateway`.* TO 'payment_user'@'%';
GRANT ALL PRIVILEGES ON `payment_gateway_test`.* TO 'payment_user'@'%';

FLUSH PRIVILEGES;