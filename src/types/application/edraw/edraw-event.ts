export type EdrawEvent = {
  id: string;
  title: string;
  description: string;
  targetPixels: number;
  regionX: number | null;
  regionY: number | null;
  regionW: number | null;
  regionH: number | null;
  startsAt: string;
  endsAt: string;
  state: "UPCOMING" | "ACTIVE" | "ENDED";
  paintedPixels: number;
  contributors: number;
};
