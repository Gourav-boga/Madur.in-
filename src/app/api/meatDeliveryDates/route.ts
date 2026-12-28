import { NextResponse } from 'next/server';
import mysql from '@/lib/mysql';
import { ensureStorefrontSchema } from '@/lib/schema';
import {
  buildOpenDeliveryDates,
  DEFAULT_MEAT_CUTOFF_TIME,
  DEFAULT_MEAT_SLOT_TAG,
  getNowIST,
  MeatDeliveryDateRow,
} from '@/lib/meatSchedule';

async function getScheduleSettings(): Promise<{
  slotTag: string;
  defaultCutoff: string;
  enableAllSundays: boolean;
}> {
  const rows = (await mysql.query(
    "SELECT `key`, `value` FROM `settings` WHERE `key` IN ('meat_delivery_slot_tag', 'meat_default_cutoff_time', 'meat_enable_all_sundays')"
  )) as Array<{ key: string; value: string }>;

  let slotTag = DEFAULT_MEAT_SLOT_TAG;
  let defaultCutoff = DEFAULT_MEAT_CUTOFF_TIME;
  let enableAllSundays = false;

  if (Array.isArray(rows)) {
    for (const r of rows) {
      if (r.key === 'meat_delivery_slot_tag' && r.value?.trim()) slotTag = r.value.trim();
      if (r.key === 'meat_default_cutoff_time' && /^\d{2}:\d{2}/.test(r.value || '')) {
        defaultCutoff = r.value.slice(0, 5);
      }
      if (r.key === 'meat_enable_all_sundays') {
        enableAllSundays = r.value === '1' || r.value === 'true';
      }
    }
  }
  return { slotTag, defaultCutoff, enableAllSundays };
}

export async function GET(request: Request) {
  try {
    await ensureStorefrontSchema();
    const { searchParams } = new URL(request.url);
    const includeAll = searchParams.get('all') === '1';

    const [{ slotTag, defaultCutoff, enableAllSundays }, rows] = await Promise.all([
      getScheduleSettings(),
      mysql.query(
        'SELECT `id`, `delivery_date`, `label`, `cutoff_time`, `is_active`, `created_at` FROM `meat_delivery_dates` ORDER BY `delivery_date` ASC'
      ) as Promise<MeatDeliveryDateRow[]>,
    ]);

    const safeRows = Array.isArray(rows) ? rows : [];
    const nowIST = getNowIST();

    if (includeAll) {
      return NextResponse.json({
        slotTag,
        defaultCutoff,
        enableAllSundays,
        nowIST,
        dates: safeRows,
      });
    }

    const openDates = buildOpenDeliveryDates({
      manualRows: safeRows,
      enableAllSundays,
      nowIST,
      defaultCutoffTime: defaultCutoff,
    });

    return NextResponse.json({
      slotTag,
      enableAllSundays,
      dates: openDates,
    });
  } catch (error: any) {
    console.error('Error fetching meat delivery dates:', error);
    return NextResponse.json({ error: error.message || 'Failed to load schedule' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureStorefrontSchema();
    const body = await request.json();

    if (body.action === 'toggleSundays') {
      const val = body.enableAllSundays ? '1' : '0';
      await mysql.query(
        "INSERT INTO `settings` (`key`, `value`) VALUES ('meat_enable_all_sundays', ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)",
        [val]
      );
      return NextResponse.json({ success: true, enableAllSundays: val === '1' });
    }

    if (body.action === 'updateSettings') {
      const slotTag =
        typeof body.slotTag === 'string' && body.slotTag.trim()
          ? body.slotTag.trim()
          : DEFAULT_MEAT_SLOT_TAG;
      const defaultCutoff =
        typeof body.defaultCutoff === 'string' && /^\d{2}:\d{2}/.test(body.defaultCutoff.trim())
          ? body.defaultCutoff.trim().slice(0, 5)
          : DEFAULT_MEAT_CUTOFF_TIME;

      await mysql.query(
        "INSERT INTO `settings` (`key`, `value`) VALUES ('meat_delivery_slot_tag', ?), ('meat_default_cutoff_time', ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)",
        [slotTag, defaultCutoff]
      );

      if (body.enableAllSundays !== undefined) {
        const val = body.enableAllSundays ? '1' : '0';
        await mysql.query(
          "INSERT INTO `settings` (`key`, `value`) VALUES ('meat_enable_all_sundays', ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)",
          [val]
        );
      }

      return NextResponse.json({ success: true, slotTag, defaultCutoff });
    }

    // Batch quick-add support
    if (Array.isArray(body.dates)) {
      let added = 0;
      for (const item of body.dates) {
        const iso = typeof item?.delivery_date === 'string' ? item.delivery_date.trim() : '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) continue;
        const label =
          typeof item?.label === 'string' && item.label.trim() ? item.label.trim() : null;
        const cutoffTime =
          typeof item?.cutoff_time === 'string' && /^\d{2}:\d{2}/.test(item.cutoff_time.trim())
            ? item.cutoff_time.trim().slice(0, 5)
            : null;

        await mysql.query(
          "INSERT INTO `meat_delivery_dates` (`delivery_date`, `label`, `cutoff_time`, `is_active`) VALUES (?, ?, ?, 1) ON DUPLICATE KEY UPDATE `label` = COALESCE(VALUES(`label`), `label`), `is_active` = 1",
          [iso, label, cutoffTime]
        );
        added++;
      }
      return NextResponse.json({ success: true, added });
    }

    const deliveryDate = typeof body.delivery_date === 'string' ? body.delivery_date.trim() : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate)) {
      return NextResponse.json({ error: 'Valid YYYY-MM-DD delivery_date is required' }, { status: 400 });
    }

    const label = typeof body.label === 'string' && body.label.trim() ? body.label.trim() : null;
    const cutoffTime =
      typeof body.cutoff_time === 'string' && /^\d{2}:\d{2}/.test(body.cutoff_time.trim())
        ? body.cutoff_time.trim().slice(0, 5)
        : null;
    const isActive = body.is_active === false || body.is_active === 0 ? 0 : 1;

    await mysql.query(
      "INSERT INTO `meat_delivery_dates` (`delivery_date`, `label`, `cutoff_time`, `is_active`) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE `label` = VALUES(`label`), `cutoff_time` = VALUES(`cutoff_time`), `is_active` = VALUES(`is_active`)",
      [deliveryDate, label, cutoffTime, isActive]
    );

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error saving meat delivery date:', error);
    return NextResponse.json({ error: error.message || 'Failed to save delivery date' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await ensureStorefrontSchema();
    const body = await request.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: 'Date ID is required' }, { status: 400 });
    }

    const updateData: Record<string, any> = {};
    if (typeof body.delivery_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.delivery_date.trim())) {
      updateData.delivery_date = body.delivery_date.trim();
    }
    if (body.label !== undefined) {
      updateData.label = typeof body.label === 'string' && body.label.trim() ? body.label.trim() : null;
    }
    if (body.cutoff_time !== undefined) {
      updateData.cutoff_time =
        typeof body.cutoff_time === 'string' && /^\d{2}:\d{2}/.test(body.cutoff_time.trim())
          ? body.cutoff_time.trim().slice(0, 5)
          : null;
    }
    if (body.is_active !== undefined) {
      updateData.is_active = body.is_active === true || body.is_active === 1 ? 1 : 0;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: 'No fields provided to update' }, { status: 400 });
    }

    await mysql.update('meat_delivery_dates', updateData, 'id', id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error updating meat delivery date:', error);
    return NextResponse.json({ error: error.message || 'Failed to update delivery date' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureStorefrontSchema();
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ error: 'Date ID is required' }, { status: 400 });
    }

    await mysql.remove('meat_delivery_dates', 'id', id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting meat delivery date:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete delivery date' }, { status: 500 });
  }
}
