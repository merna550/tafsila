"use client";
/** The photos card wired to its data: loads the order's photos and connects add and remove. */
import type { ReactElement } from "react";
import { OrderPhotosCard } from "./components/OrderPhotosCard";
import { useOrderPhotoActions } from "./hooks/use-order-photo-actions";
import { useOrderPhotos } from "./hooks/use-order-photos";

/**
 * Renders the photos card of one order.
 *
 * @param props - The order id.
 * @param props.orderId - Order id.
 * @returns The card.
 */
export function OrderPhotosSection({ orderId }: Readonly<{ orderId: string }>): ReactElement {
  const query = useOrderPhotos(orderId);
  const actions = useOrderPhotoActions(orderId);
  const photos = query.data?.photos ?? [];
  return (
    <OrderPhotosCard
      photos={photos}
      loading={query.isPending}
      loaded={query.isSuccess}
      adding={actions.adding}
      removing={actions.removing}
      problem={actions.problem}
      onAdd={(files) => void actions.add(files, photos.length)}
      onRemove={(index) => void actions.remove(index)}
    />
  );
}
