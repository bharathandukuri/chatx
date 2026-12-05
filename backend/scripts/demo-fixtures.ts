import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import type { UploadCategory } from "@/storage/storage.provider";

export interface DemoFileSpec {
  url: string;
  key: string;
  type: string;
  name: string;
  size: number;
}

const TINY_MP4_BASE64 =
  "AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAPzbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAJxAAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAx10cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAJxAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAeAAAAEOAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAACcQAAAAAAABAAAAAAKVbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAoAAABkABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAACQG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAgBzdGJsAAAAsHN0c2QAAAAAAAAAAQAAAKBhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAeABDgBIAAAASAAAAAAAAAABGUxhdmM2Mi4yOC4xMDMgbGlib3BlbmgyNjQAAAAAAAAAGP//AAAAJmF2Y0MBQsAV/+EAD2dCwBWMaB4I3rAQHhEI1AEABGjOPIAAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAAS+AAAEvgAAAAYc3R0cwAAAAAAAAABAAAAMgAACAAAAAAkc3RzcwAAAAAAAAAFAAAAAQAAAAsAAAAVAAAAHwAAACkAAAAcc3RzYwAAAAAAAAABAAAAAQAAADIAAAABAAAA3HN0c3oAAAAAAAAAAAAAADIAAAN1AAAALwAAABMAAAANAAAADQAAAA0AAAANAAAADQAAAA0AAAANAAADkAAAANcAAAAXAAAAGAAAABIAAAANAAAADQAAAA0AAAANAAAADQAAA5AAAADXAAAAFwAAABgAAAASAAAADQAAAA0AAAANAAAADQAAAA0AAAOQAAAA1wAAABcAAAAYAAAAEgAAAA0AAAANAAAADQAAAA0AAAANAAADkAAAANcAAAAXAAAAGAAAABIAAAANAAAADQAAAA0AAAANAAAADQAAABRzdGNvAAAAAAAAAAEAAAQjAAAAYnVkdGEAAABabWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAbWRpcmFwcGwAAAAAAAAAAAAAAAAtaWxzdAAAACWpdG9vAAAAHWRhdGEAAAABAAAAAExhdmY2Mi4xMi4xMDMAAAAIZnJlZQAAF75tZGF0AAADcWW4AAR4jFAAEJ+OAY4MnJycnJycnJycnJycnJycnJycnJycnJycnJycnJ1f//EMF0BCmRAFWr/UK2ggWZ+AR1pIHgAgZ0zRjcFqUkvtpt+NNra2tra2tra2tra2tra2tra2tra2tra2tr/44B2C3ATSMyrV8JaQQWd8AhVJMH8AEPvkbMbHrq4pyrr2hNDzU39S0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLSxT13hPD3eurp6euuuuuuuuuuuuuuuuuuuuuuuuunrrp6euuuuuuuuuuuuuuuuuuuuuuuuunrrp6euuuuuuuuuuuuuuuuuuuuuuuuunrrp6euuuuuuuuuuuuuuuuuuuuuuuuunrrp6euuuuuuuuviH/+CuA4hHJLfEAEAAQHEIQABARQHBOPLDgnHl+B5Clh5Cl+1Vrjw//BVCQAgSQYBOwOCceX8DyFL+nrrrrrrrrrrrp666enrrrrrrrrrmcXvS0sz2p666666666666euunp6666666668P8AgGwWwHIZiy3xAADAFQgAIiwcEGMg4IMZweDMg8GZa2v4cf7BVCAJjihCZFg4IMZ4PBma666666666666euunp6666666666WlpaWuuuuuuuuuuuunrrp6euuuuuuuuuuuuuuuuuuuuuuuuunrrp6euuuuuuuuuuuuuuuuuuuuuuuuunrrp6euuuuuuuuuuuuuuuuuuuuuuuuunrrp6euuuuuuuuuuuuuuuuuuuuuuuuunrr/CYePQLOAOLQtu8cQSmgguzwBQ1I1r78AMQAP6qSKpvi1kTwJBf9ra2tra2tra2tra2tra2tra2tra2tra2trwEP/0CqJQhA58AmZp68QCml/gEIoyZGniACVZf6f/+PwWkwOICCssqc2m3bbFvKnNpt22xbypzabdtsW8qc2m3bbFvKnNpt22xbypzabdtsW8qc2m3bbFvKnNpt22xbypzabdtsW8qc2m3bbFvKnNpt22xbypzabdtsW8qc2m3bbFvKnNpt22xbypzabdtsW8qc2m3bbFvKnNpt22xbypzabdtsW8qc2m3bbFvKnNpt22xbypzabdtsW8qc2m3bbFvKnNpt22xbypzabdtsW8qc2m3bbFvKnNpt22xbypzabdtsW8qc2m3bbFvKnNpt22xbypzabdtuAAAAAK2HgAH5HgN/YJTmJGJZiRiXf2CWYkYlmJGJd8OLbb22//U5o5rIaIa+4BHYAAAAPYeAAvkDeA4e4eT6PgEegAAAACWHgAP5AT4B/4AAAAAlh4AE+QGeAf+AAAAAJYeABfkB3gH/gAAAACWHgAb5Ad4B/4AAAAAlh4AH+QHeAf+AAAAAJYeACPkB3gH/gAAAACWHgAn5Ad4B/4AAAA4xluAAGCeIxQABEXjgAEo4AycnJycnJycnJycnJycnJycnJycnJycnJycnJycnX//xDBdAQo2YCVq/4RMyCASELwAjn0tEQcAEDGkY85zgtaVeSWsl/QmELWv9ttra2tra2tra2tra2tra2tra2tra2tra2v/jgHYLcBNE7tWr4QmRBASFLgBCNtSIw/ABD5tEPucx664p6XyXKy56OxmxcfrW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbWKcnT8NzU3Pg6HXXFPX97p66666666666666666666666664p6/WtddPT111111111111111111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109ddPT1111111118QD/+CuA4hColsviAAgACBQhAgAKgOCKTLDgiky/A8RJYeIkv2trjw//BVCQAQNYGABFgDgiky/geIkv6euuuuuuuuuuunrrp6euuuuuuuuunrrp6euuuuuuuuuuunrrp6euuuuuuuuvD/AIBsFsByGImW+IAAaA6EAARlg4IGMg4IGM4PAzIPAzLW1/Dj/YKoQARGvCBdkwcEDGeDwMzXXXXXXXXXXXXT1109PXXXXXXXXXXXXXXXXXXXXXXXXXT1109PXXXXXXXXXXXXXXXXXXXXXXXXXT1109PXXXXXXXXXXXXXXXXXXXXXXXXXT1109PXXXXXXXXXXXXXXXXXXXXXXXXXT1109PXXXXXXXXXXXXXXXXXXXXXXXXXT11/hYP9As4AsdsE5I7wlNBBdngCUOmy7r78AHOA16uaOpvi1JidbmTmf+1tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW14CH/6BVEoQgY8AG3TnzxAKaX+AHOaMSsaeIACd5f6f/+PwWkwOIBB2WVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu23AAAANNh4AB+QP4IeqVB0NuHaZ7HY/sdjmiXiyiynYnYDfVPZ3h47w8d4eO8PHeL4iB1bQHVtHh1bQHVtHw4vQmFsJhf+rCYX8Qv3A6toDq2jwgd4eO8X17699ehE7w8d4eO8PHeHjvD/UifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifWVdEb6t9W+rfVvq31b6t9W+rfVvq31b6t9W+rfVvq31b6t9W+rfVvq31b6t9W+rfVvq2AAAAAE2HgAL5AT4DgCCzpOZOZ/iFgEegAAAAUYeAA/kBngOAILOlhMLQSC4hYBHoAAAAOYeABPkB3gODq/1eAR6AAAAAJYeABfkB3gH/gAAAACWHgAb5Ad4B/4AAAAAlh4AH+QHeAf+AAAAAJYeACPkB3gH/gAAAACWHgAn5Ad4B/4AAAA4xluAACAniMUAARF44ABKOAMnJycnJycnJycnJycnJycnJycnJycnJycnJycnJ1//8QwXQEKNmAlav+ETMggEhC8AI59LREHABAxpGPOc4LWlXklrJf0JhC1r/bba2tra2tra2tra2tra2tra2tra2tra2tr/44B2C3ATRO7Vq+EJkQQEhS4AQjbUiMPwAQ+bRD7nMeuuKel8lysuejsZsXH61tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1inJ0/Dc1Nz4Oh11xT1/e6euuuuuuuuuuuuuuuuuuuuuuuuuKev1rXXT09dddddddddddddddddddddddddPXXT09dddddddddddddddddddddddddPXXT09dddddddddddddddddddddddddPXXT09ddddddddfEA//grgOIQqJbL4gAIAAgUIQIACoDgikyw4IpMvwPESWHiJL9ra48P/wVQkAEDWBgARYA4IpMv4HiJL+nrrrrrrrrrrrp666enrrrrrrrrrp666enrrrrrrrrrrrp666enrrrrrrrrrw/wCAbBbAchiJlviAAGgOhAAEZYOCBjIOCBjODwMyDwMy1tfw4/2CqEAERrwgXZMHBAxng8DM11111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109df4WD/QLOALHbBOSO8JTQQXZ4AlDpsu6+/ABzgNermjqb4tSYnW5k5n/tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1teAh/+gVRKEIGPABt0588QCml/gBzmjErGniAAneX+n//j8FpMDiAQdllTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbttwAAANNh4AB+QP4IeqVB0NuHaZ7HY/sdjmiXiyiynYnYDfVPZ3h47w8d4eO8PHeL4iB1bQHVtHh1bQHVtHw4vQmFsJhf+rCYX8Qv3A6toDq2jwgd4eO8X17699ehE7w8d4eO8PHeHjvD/UifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifWVdEb6t9W+rfVvq31b6t9W+rfVvq31b6t9W+rfVvq31b6t9W+rfVvq31b6t9W+rfVvq2AAAAAE2HgAL5AT4DgCCzpOZOZ/iFgEegAAAAUYeAA/kBngOAILOlhMLQSC4hYBHoAAAAOYeABPkB3gODq/1eAR6AAAAAJYeABfkB3gH/gAAAACWHgAb5Ad4B/4AAAAAlh4AH+QHeAf+AAAAAJYeACPkB3gH/gAAAACWHgAn5Ad4B/4AAAA4xluAACgniMUAARF44ABKOAMnJycnJycnJycnJycnJycnJycnJycnJycnJycnJ1//8QwXQEKNmAlav+ETMggEhC8AI59LREHABAxpGPOc4LWlXklrJf0JhC1r/bba2tra2tra2tra2tra2tra2tra2tra2tr/44B2C3ATRO7Vq+EJkQQEhS4AQjbUiMPwAQ+bRD7nMeuuKel8lysuejsZsXH61tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1inJ0/Dc1Nz4Oh11xT1/e6euuuuuuuuuuuuuuuuuuuuuuuuuKev1rXXT09dddddddddddddddddddddddddPXXT09dddddddddddddddddddddddddPXXT09dddddddddddddddddddddddddPXXT09ddddddddfEA//grgOIQqJbL4gAIAAgUIQIACoDgikyw4IpMvwPESWHiJL9ra48P/wVQkAEDWBgARYA4IpMv4HiJL+nrrrrrrrrrrrp666enrrrrrrrrrp666enrrrrrrrrrrrp666enrrrrrrrrrw/wCAbBbAchiJlviAAGgOhAAEZYOCBjIOCBjODwMyDwMy1tfw4/2CqEAERrwgXZMHBAxng8DM11111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109df4WD/QLOALHbBOSO8JTQQXZ4AlDpsu6+/ABzgNermjqb4tSYnW5k5n/tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1teAh/+gVRKEIGPABt0588QCml/gBzmjErGniAAneX+n//j8FpMDiAQdllTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbttwAAANNh4AB+QP4IeqVB0NuHaZ7HY/sdjmiXiyiynYnYDfVPZ3h47w8d4eO8PHeL4iB1bQHVtHh1bQHVtHw4vQmFsJhf+rCYX8Qv3A6toDq2jwgd4eO8X17699ehE7w8d4eO8PHeHjvD/UifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifWVdEb6t9W+rfVvq31b6t9W+rfVvq31b6t9W+rfVvq31b6t9W+rfVvq31b6t9W+rfVvq2AAAAAE2HgAL5AT4DgCCzpOZOZ/iFgEegAAAAUYeAA/kBngOAILOlhMLQSC4hYBHoAAAAOYeABPkB3gODq/1eAR6AAAAAJYeABfkB3gH/gAAAACWHgAb5Ad4B/4AAAAAlh4AH+QHeAf+AAAAAJYeACPkB3gH/gAAAACWHgAn5Ad4B/4AAAA4xluAADAniMUAARF44ABKOAMnJycnJycnJycnJycnJycnJycnJycnJycnJycnJ1//8QwXQEKNmAlav+ETMggEhC8AI59LREHABAxpGPOc4LWlXklrJf0JhC1r/bba2tra2tra2tra2tra2tra2tra2tra2tr/44B2C3ATRO7Vq+EJkQQEhS4AQjbUiMPwAQ+bRD7nMeuuKel8lysuejsZsXH61tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1inJ0/Dc1Nz4Oh11xT1/e6euuuuuuuuuuuuuuuuuuuuuuuuuKev1rXXT09dddddddddddddddddddddddddPXXT09dddddddddddddddddddddddddPXXT09dddddddddddddddddddddddddPXXT09ddddddddfEA//grgOIQqJbL4gAIAAgUIQIACoDgikyw4IpMvwPESWHiJL9ra48P/wVQkAEDWBgARYA4IpMv4HiJL+nrrrrrrrrrrrp666enrrrrrrrrrp666enrrrrrrrrrrrp666enrrrrrrrrrw/wCAbBbAchiJlviAAGgOhAAEZYOCBjIOCBjODwMyDwMy1tfw4/2CqEAERrwgXZMHBAxng8DM11111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109ddPT111111111111111111111111109df4WD/QLOALHbBOSO8JTQQXZ4AlDpsu6+/ABzgNermjqb4tSYnW5k5n/tbW1tbW1tbW1tbW1tbW1tbW1tbW1tbW1teAh/+gVRKEIGPABt0588QCml/gBzmjErGniAAneX+n//j8FpMDiAQdllTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbtti3lTm027bYt5U5tNu22LeVObTbttwAAANNh4AB+QP4IeqVB0NuHaZ7HY/sdjmiXiyiynYnYDfVPZ3h47w8d4eO8PHeL4iB1bQHVtHh1bQHVtHw4vQmFsJhf+rCYX8Qv3A6toDq2jwgd4eO8X17699ehE7w8d4eO8PHeHjvD/UifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifUifWVdEb6t9W+rfVvq31b6t9W+rfVvq31b6t9W+rfVvq31b6t9W+rfVvq31b6t9W+rfVvq2AAAAAE2HgAL5AT4DgCCzpOZOZ/iFgEegAAAAUYeAA/kBngOAILOlhMLQSC4hYBHoAAAAOYeABPkB3gODq/1eAR6AAAAAJYeABfkB3gH/gAAAACWHgAb5Ad4B/4AAAAAlh4AH+QHeAf+AAAAAJYeACPkB3gH/gAAAACWHgAn5Ad4B/4A==";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

export function createPngBuffer(
  width: number,
  height: number,
  primaryRgb: [number, number, number],
  secondaryRgb: [number, number, number]
): Buffer {
  const rowSize = 1 + width * 4;
  const raw = Buffer.alloc(rowSize * height);
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.28;

  for (let y = 0; y < height; y++) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0;
    const t = y / Math.max(1, height - 1);
    for (let x = 0; x < width; x++) {
      const idx = rowStart + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const inCenter = dx * dx + dy * dy < radius * radius;
      const mix = inCenter ? 0.85 : t * 0.45;
      raw[idx] = Math.round(primaryRgb[0] * (1 - mix) + secondaryRgb[0] * mix);
      raw[idx + 1] = Math.round(
        primaryRgb[1] * (1 - mix) + secondaryRgb[1] * mix
      );
      raw[idx + 2] = Math.round(
        primaryRgb[2] * (1 - mix) + secondaryRgb[2] * mix
      );
      raw[idx + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

export function createWavBuffer(freqHz = 440, durationSec = 1.5): Buffer {
  const sampleRate = 8000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const envelope = Math.max(0, 1 - t / durationSec);
    const sample = Math.sin(2 * Math.PI * freqHz * t) * 0.25 * envelope;
    buf.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }
  return buf;
}

export function createVideoBuffer(): Buffer {
  return Buffer.from(TINY_MP4_BASE64, "base64");
}

export function createPdfBuffer(heading: string, bodyLine: string): Buffer {
  const esc = (s: string) => s.replace(/[()\\]/g, "\\$&");
  const content = `BT /F1 16 Tf 56 720 Td (${esc(heading)}) Tj 0 -28 Td /F1 11 Tf (${esc(bodyLine)}) Tj ET`;
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${Buffer.byteLength(content, "utf8")} >>\nstream\n${content}\nendstream\nendobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];

  let body = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, "utf8"));
    body += obj;
  }
  const xrefOffset = Buffer.byteLength(body, "utf8");
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(body + xref + trailer, "utf8");
}

export function createZipBuffer(
  entries: Array<{ name: string; content: string }>
): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const dataBuf = Buffer.from(entry.content, "utf8");
    const crc = crc32(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    const localBlock = Buffer.concat([localHeader, nameBuf, dataBuf]);
    localParts.push(localBlock);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(Buffer.concat([centralHeader, nameBuf]));
    offset += localBlock.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

export async function writeDemoFile(
  uploadRootDir: string,
  category: UploadCategory,
  filename: string,
  mimeType: string,
  displayName: string,
  data: Buffer
): Promise<DemoFileSpec> {
  const categoryDir = path.resolve(uploadRootDir, category);
  await fs.promises.mkdir(categoryDir, { recursive: true });
  const targetPath = path.resolve(categoryDir, filename);
  await fs.promises.writeFile(targetPath, data);

  const key = `${category}/${filename}`;
  return {
    url: `/uploads/${key}`,
    key,
    type: mimeType,
    name: displayName,
    size: data.length,
  };
}

export async function cleanupDemoFiles(uploadRootDir: string): Promise<void> {
  for (const category of ["avatars", "images", "videos", "attachments"] as const) {
    const dir = path.resolve(uploadRootDir, category);
    if (!fs.existsSync(dir)) continue;
    const files = await fs.promises.readdir(dir);
    for (const file of files) {
      if (file.startsWith("demo-")) {
        await fs.promises.unlink(path.join(dir, file));
      }
    }
  }
}

export function deterministicDemoTag(name: string): string {
  return crypto.createHash("sha256").update(name).digest("hex").slice(0, 8);
}
