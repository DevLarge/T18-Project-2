import { Link } from 'react-router';
import { Bottle } from '../../../components/ui/Bottle';
import { formatCount } from '../../../lib/format';
import { buildSearchUrl } from '../../../lib/searchParams';
import type { CategoryCount } from '../../../lib/types';
import { WINE_TYPE_ORDER, WINE_TYPES, wineTypeToken } from '../../../lib/wineTypes';
import styles from './CategoryList.module.css';

/**
 * Category shortcuts as a «wine shelf»: one tall tile per type, with a big bottle. They are
 * links (not buttons) to the search page with a type filter. Categories with 0 wines are hidden.
 */
export function CategoryList({ categories }: { categories: CategoryCount[] }) {
  const byType = new Map(categories.map((c) => [c.type, c.count]));
  const visible = WINE_TYPE_ORDER.filter((type) => (byType.get(type) ?? 0) > 0);

  return (
    <ul role="list" className={styles.list}>
      {visible.map((type) => {
        const count = byType.get(type) ?? 0;
        return (
          <li key={type}>
            <Link
              to={buildSearchUrl({ types: [type] })}
              className={styles.link}
              style={{ ['--cat-bg' as string]: `var(--type-${wineTypeToken(type)}-bg)` }}
            >
              <Bottle type={type} size={96} className={styles.bottle} />
              <span className={styles.name}>{WINE_TYPES[type].plural}</span>
              <span className={styles.count}>{formatCount(count)} viner</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
