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

    // Insert Fresh Meat 1s earlier so ORDER BY created_at DESC puts Fresh Farm first, Fresh Meat second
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
 * Ensures additive columns for 50/50 Fresh Farm & Fresh Meat, multi-media products,
 * targeted hero slides, and one-time starter Fresh Meat categories & Hero Banners exist without altering existing rows.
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
        ensureColumn('products', 'gallery_urls', 'TEXT DEFAULT NULL'),
        ensureColumn('products', 'video_url', 'TEXT DEFAULT NULL'),
        ensureColumn('hero_slides', 'target_url', "VARCHAR(255) NOT NULL DEFAULT '/products'"),
        ensureColumn('hero_slides', 'cta_label', "VARCHAR(60) NOT NULL DEFAULT 'Shop Now'"),
      ]);
      await Promise.all([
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
