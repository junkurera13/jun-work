// Stands in for Next's <Image> (the section came from Gizmo's Next site): here a picture is
// just its URL, and an <img> shows it.
import type { ImgHTMLAttributes } from "react";

export type StaticImageData = string;

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: StaticImageData;
  fill?: boolean;
  preload?: boolean;
};

export default function Image({ src, fill, preload, alt = "", ...rest }: Props) {
  void fill;
  void preload;
  return <img src={src} alt={alt} decoding="async" draggable={false} {...rest} />;
}
