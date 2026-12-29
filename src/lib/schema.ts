import mysql from './mysql';

let migrationPromise: Promise<void> | null = null;

async function ensureColumn(table: string, column: string, definition: string) {
  try {
    const existing = await mysql.query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [column]);
    if (!Array.isArray(existing) || existing.length === 0) {
      await mysql.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    }
  } catch (err: any) {
    console.warn(`Schema check skipped for ${table}.${column}:`, err?.message);
  }
}

async function ensureLongTextColumn(table: string, column: string) {
  try {
    const existing = await mysql.query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [column]);
    if (Array.isArray(existing) && existing.length > 0) {
      const colType = String(existing[0]?.Type || '').toLowerCase();
      if (colType !== 'longtext') {
        await mysql.query(`ALTER TABLE \`${table}\` MODIFY COLUMN \`${column}\` LONGTEXT DEFAULT NULL`);
      }
    }
  } catch (err: any) {
    console.warn(`Column widen skipped for ${table}.${column}:`, err?.message);
  }
}

async function ensureUploadedMediaTable() {
  try {
    await mysql.query(`
      CREATE TABLE IF NOT EXISTS \`uploaded_media\` (
        \`filename\` VARCHAR(255) PRIMARY KEY,
        \`mime_type\` VARCHAR(120) NOT NULL,
        \`data\` LONGBLOB NOT NULL,
        \`size_bytes\` INT NOT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  } catch (err: any) {
    console.warn('uploaded_media table check skipped:', err?.message);
  }
}

async function ensureOrdersStatusColumn() {
  try {
    const existing = await mysql.query("SHOW COLUMNS FROM `orders` LIKE 'status'");
    if (Array.isArray(existing) && existing.length > 0) {
      const colType = String(existing[0]?.Type || '').toLowerCase();
      if (colType !== 'varchar(40)') {
        await mysql.query(
          "ALTER TABLE `orders` MODIFY COLUMN `status` VARCHAR(40) NOT NULL DEFAULT 'pending'"
        );
      }
    }
  } catch (err: any) {
    console.warn('orders.status widen skipped:', err?.message);
  }
}

async function ensureMeatLocationsTable() {
  try {
    await mysql.query(`
      CREATE TABLE IF NOT EXISTS \`meat_locations\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(255) NOT NULL,
        \`area\` VARCHAR(150) DEFAULT NULL,
        \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
        \`display_order\` INT NOT NULL DEFAULT 0,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  } catch (err: any) {
    console.warn('meat_locations table check skipped:', err?.message);
  }
}

async function ensureMeatDeliveryDatesTable() {
  try {
    await mysql.query(`
      CREATE TABLE IF NOT EXISTS \`meat_delivery_dates\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`delivery_date\` VARCHAR(10) NOT NULL UNIQUE,
        \`label\` VARCHAR(150) DEFAULT NULL,
        \`cutoff_time\` VARCHAR(10) DEFAULT NULL,
        \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await mysql.query(
      "INSERT IGNORE INTO `settings` (`key`, `value`) VALUES ('meat_delivery_slot_tag', 'Morning deliveries up to 10:00 AM'), ('meat_default_cutoff_time', '13:00'), ('meat_enable_all_sundays', '0'), ('meat_unlisted_community_msg', 'Your community isn\\'t listed? No worries! 😊 Ping us on WhatsApp. We\\'ll help you with your order.')"
    );
  } catch (err: any) {
    console.warn('meat_delivery_dates table check skipped:', err?.message);
  }
}

async function ensureUserAddressesTable() {
  try {
    await mysql.query(`
      CREATE TABLE IF NOT EXISTS \`user_addresses\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_email\` VARCHAR(255) NOT NULL,
        \`label\` VARCHAR(60) NOT NULL DEFAULT 'Home',
        \`full_name\` VARCHAR(255) NOT NULL,
        \`phone\` VARCHAR(25) NOT NULL,
        \`address\` TEXT NOT NULL,
        \`community\` VARCHAR(255) DEFAULT NULL,
        \`block\` VARCHAR(100) DEFAULT NULL,
        \`flat_number\` VARCHAR(100) DEFAULT NULL,
        \`location_link\` TEXT DEFAULT NULL,
        \`is_default\` TINYINT(1) NOT NULL DEFAULT 0,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX \`idx_user_addresses_email\` (\`user_email\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  } catch (err: any) {
    console.warn('user_addresses table check skipped:', err?.message);
  }
}

const STARTER_MEAT_CATEGORIES = [
  { id: 'meat-chicken', name: 'Chicken', image_url: '/categories/chicken.jpg', display_order: 1 },
  { id: 'meat-goat', name: 'Goat', image_url: '/categories/goat.jpg', display_order: 2 },
  { id: 'meat-pottelu', name: 'Pottelu', image_url: '/categories/pottelu.jpg', display_order: 3 },
  { id: 'meat-boneless', name: 'Boneless', image_url: '/categories/boneless.jpg', display_order: 4 },
  { id: 'meat-cuts', name: 'Meat Cuts', image_url: '/categories/meat-cuts.jpg', display_order: 5 },
];

async function seedStarterMeatCategoriesOnce() {
  try {
    const seeded = await mysql.query(
      "SELECT `value` FROM `settings` WHERE `key` = 'meat_categories_seeded' LIMIT 1"
    );
    if (Array.isArray(seeded) && seeded.length > 0) return;

    const existingMeat = await mysql.query(
      "SELECT COUNT(*) as cnt FROM `categories` WHERE `vertical` = 'meat'"
    );
    const count = Number(existingMeat?.[0]?.cnt || 0);

    if (count === 0) {
      for (const cat of STARTER_MEAT_CATEGORIES) {
        await mysql.query(
          "INSERT IGNORE INTO `categories` (`id`, `name`, `image_url`, `vertical`, `display_order`) VALUES (?, ?, ?, 'meat', ?)",
          [cat.id, cat.name, cat.image_url, cat.display_order]
        );
      }
    }

    await mysql.query(
      "INSERT INTO `settings` (`key`, `value`) VALUES ('meat_categories_seeded', '1') ON DUPLICATE KEY UPDATE `value` = '1'"
    );
  } catch (err: any) {
    console.warn('Starter meat categories seed skipped:', err?.message);
  }
}

async function seedStarterHeroBannersOnce() {
  try {
    const seeded = await mysql.query(
      "SELECT `value` FROM `settings` WHERE `key` = 'hero_banners_seeded' LIMIT 1"
    );
    if (Array.isArray(seeded) && seeded.length > 0) return;

    const existing = await mysql.query(
      "SELECT `image_url` FROM `hero_slides` WHERE `image_url` IN ('/hero/banner-fresh-farm.jpg', '/hero/banner-fresh-meat.jpg')"
    );
    const existingUrls = new Set(
      Array.isArray(existing) ? existing.map((r: any) => r.image_url) : []
    );

    if (!existingUrls.has('/hero/banner-fresh-meat.jpg')) {
      await mysql.query(
        "INSERT INTO `hero_slides` (`image_url`, `title`, `subtitle`, `target_url`, `cta_label`, `active`, `created_at`) VALUES (?, ?, ?, ?, ?, 1, DATE_SUB(NOW(), INTERVAL 1 SECOND))",
        [
          '/hero/banner-fresh-meat.jpg',
          'Fresh Meat, Delivered Fresh',
          'Farm-fresh quality. Carefully packed. At your doorstep.',
          '/products?vertical=meat',
          'Shop Fresh Meat',
        ]
      );
    }

    if (!existingUrls.has('/hero/banner-fresh-farm.jpg')) {
      await mysql.query(
        "INSERT INTO `hero_slides` (`image_url`, `title`, `subtitle`, `target_url`, `cta_label`, `active`, `created_at`) VALUES (?, ?, ?, ?, ?, 1, NOW())",
        [
          '/hero/banner-fresh-farm.jpg',
          'Fresh Farm, Delivered Pure',
          'Natural milk, eggs, honey & oils. At your doorstep.',
          '/products?vertical=farm',
          'Shop Fresh Farm',
        ]
      );
    }

    await mysql.query(
      "INSERT INTO `settings` (`key`, `value`) VALUES ('hero_banners_seeded', '1') ON DUPLICATE KEY UPDATE `value` = '1'"
    );
  } catch (err: any) {
    console.warn('Starter hero banners seed skipped:', err?.message);
  }
}

/**
 * Ensures additive columns, LONGTEXT media columns, persistent uploaded_media backup table,
 * and one-time starter Fresh Meat categories & Hero Banners exist without altering existing rows.
 */
export async function ensureStorefrontSchema(): Promise<void> {
  if (!migrationPromise) {
    migrationPromise = (async () => {
      await Promise.all([
        ensureColumn('categories', 'vertical', "VARCHAR(20) NOT NULL DEFAULT 'farm'"),
        ensureColumn('categories', 'display_order', 'INT NOT NULL DEFAULT 0'),
        ensureColumn('products', 'description', 'TEXT DEFAULT NULL'),
        ensureColumn('products', 'section_tag', "VARCHAR(20) NOT NULL DEFAULT 'running'"),
        ensureColumn('products', 'badge_text', 'VARCHAR(60) DEFAULT NULL'),
        ensureColumn('products', 'gallery_urls', 'LONGTEXT DEFAULT NULL'),
        ensureColumn('products', 'video_url', 'LONGTEXT DEFAULT NULL'),
        ensureColumn('products', 'unit_prices', 'LONGTEXT DEFAULT NULL'),
        ensureColumn('hero_slides', 'target_url', "VARCHAR(255) NOT NULL DEFAULT '/products'"),
        ensureColumn('hero_slides', 'cta_label', "VARCHAR(60) NOT NULL DEFAULT 'Shop Now'"),
        ensureColumn('orders', 'meat_community', 'VARCHAR(255) DEFAULT NULL'),
        ensureColumn('orders', 'meat_delivery_date', 'VARCHAR(32) DEFAULT NULL'),
        ensureUploadedMediaTable(),
        ensureMeatLocationsTable(),
        ensureMeatDeliveryDatesTable(),
        ensureUserAddressesTable(),
      ]);

      await Promise.all([
        ensureLongTextColumn('products', 'image_url'),
        ensureLongTextColumn('products', 'gallery_urls'),
        ensureLongTextColumn('products', 'video_url'),
        ensureLongTextColumn('products', 'unit'),
        ensureOrdersStatusColumn(),
        seedStarterMeatCategoriesOnce(),
        seedStarterHeroBannersOnce(),
      ]);
    })().catch((err) => {
      migrationPromise = null;
      console.warn('Schema migration warning:', err?.message);
    });
  }
  return migrationPromise;
}
