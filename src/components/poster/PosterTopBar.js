// Running offer bar above the site header, only on pages of a category with Customise Display.
import { OfferBar } from './PosterBlocks';
import { usePosterDisplay } from './usePoster';

export default function PosterTopBar({ initial, categoryId, productPage }) {
  const display = usePosterDisplay(initial, categoryId);
  const marquee = display?.config?.marquee;
  if (!categoryId || !marquee?.enabled) return null;
  if (productPage && marquee.onProductPages === false) return null;
  return <OfferBar marquee={marquee} />;
}
