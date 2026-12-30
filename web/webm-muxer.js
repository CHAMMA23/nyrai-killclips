"use strict";

((root) => {
	const EL = {
		ebml: 0x1a45dfa3,
		ebmlVersion: 0x4286,
		ebmlReadVersion: 0x42f7,
		ebmlMaxIdLength: 0x42f2,
		ebmlMaxSizeLength: 0x42f3,
		docType: 0x4282,
		docTypeVersion: 0x4287,
		docTypeReadVersion: 0x4285,
		segment: 0x18538067,
		seekHead: 0x114d9b74,
		seek: 0x4dbb,
		seekId: 0x53ab,
		seekPosition: 0x53ac,
		info: 0x1549a966,
		timestampScale: 0x2ad7b1,
		duration: 0x4489,
		muxingApp: 0x4d80,
		writingApp: 0x5741,
		tracks: 0x1654ae6b,
		trackEntry: 0xae,
		trackNumber: 0xd7,
		trackUid: 0x73c5,
		trackType: 0x83,
		flagLacing: 0x9c,
		codecId: 0x86,
		video: 0xe0,
		pixelWidth: 0xb0,
		pixelHeight: 0xba,
		colour: 0x55b0,
		matrixCoefficients: 0x55b1,
		range: 0x55b9,
		transferCharacteristics: 0x55ba,
		primaries: 0x55bb,
		cues: 0x1c53bb6b,
		cuePoint: 0xbb,
		cueTime: 0xb3,
		cueTrackPositions: 0xb7,
		cueTrack: 0xf7,
		cueClusterPosition: 0xf1,
		cluster: 0x1f43b675,
		timestamp: 0xe7,
		simpleBlock: 0xa3,
		blockGroup: 0xa0,
		block: 0xa1,
		blockDuration: 0x9b,
		referenceBlock: 0xfb,
		tags: 0x1254c367,
		tag: 0x7373,
		targets: 0x63c0,
		simpleTag: 0x67c8,
		tagName: 0x45a3,
		tagString: 0x4487,
		tagBinary: 0x4485,
	};

	const APP = "nyrai-killclips";
	const POS_BYTES = 4;
	const SEGMENT_SIZE_BYTES = 8;
	const MAX_BLOCK_OFFSET = 32767;

	const idLength = (id) =>
		id > 0xffffff ? 4 : id > 0xffff ? 3 : id > 0xff ? 2 : 1;

	const vintLength = (n) => {
		let len = 1;
		while (len < 8 && n >= 2 ** (7 * len) - 1) len++;
		return len;
	};

	const uintLength = (n) => {
		let len = 1;
		while (len < 8 && n >= 2 ** (8 * len)) len++;
		return len;
	};

	const intLength = (n) => {
		let len = 1;
		while (len < 8 && (n < -(2 ** (8 * len - 1)) || n >= 2 ** (8 * len - 1)))
			len++;
		return len;
	};

	const ascii = (s) => {
		const out = new Uint8Array(s.length);
		for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0x7f;
		return out;
	};

	const utf8 = new TextEncoder();
	const fromUtf8 = new TextDecoder();

	const idBytes = (id) => {
		const len = idLength(id);
		const out = new Uint8Array(len);
		for (let i = len - 1, v = id; i >= 0; i--, v = Math.floor(v / 256))
			out[i] = v % 256;
		return out;
	};

	const master = (id, children, sizeBytes) => ({
		k: "m",
		id,
		children,
		sizeBytes,
	});
	const uint = (id, value, bytes) => ({
		k: "u",
		id,
		value,
		bytes: bytes || uintLength(value),
	});
	const int = (id, value) => ({
		k: "u",
		id,
		value: value < 0 ? value + 2 ** (8 * intLength(value)) : value,
		bytes: intLength(value),
	});
	const float = (id, value) => ({ k: "f", id, value });
	const bytes = (id, data) => ({ k: "b", id, data });

	function measure(node) {
		let size;
		if (node.k === "m") {
			size = 0;
			for (const child of node.children) size += measure(child);
		} else if (node.k === "u") size = node.bytes;
		else if (node.k === "f") size = 8;
		else if (node.k === "b") size = node.data.length;
		else size = 4 + node.data.byteLength;
		node.size = size;
		node.sizeLen = node.sizeBytes || vintLength(size);
		node.total = idLength(node.id) + node.sizeLen + size;
		return node.total;
	}

	function mux(opts) {
		const frames = opts.frames;
		const t0 = frames[0].ts;
		const rel = frames.map((f) => Math.max(0, Math.round(f.ts - t0)));
		const last = frames.length - 1;
		const lastMs = Math.max(1, Math.round(opts.durationMs - rel[last]));
		const durationMs = rel[last] + lastMs;

		const clusters = [];
		let current = null;
		for (let i = 0; i < frames.length; i++) {
			if (!current || frames[i].key || rel[i] - current.ts > MAX_BLOCK_OFFSET) {
				current = { ts: rel[i], blocks: [] };
				clusters.push(current);
			}
			const block = {
				k: "s",
				id: i === last ? EL.block : EL.simpleBlock,
				offset: rel[i] - current.ts,
				key: i !== last && frames[i].key,
				data: frames[i].data,
			};
			if (i < last) {
				current.blocks.push(block);
				continue;
			}
			const group = [block, uint(EL.blockDuration, lastMs)];
			if (!frames[i].key && i > 0)
				group.push(int(EL.referenceBlock, rel[i - 1] - rel[i]));
			current.blocks.push(master(EL.blockGroup, group));
		}

		const clusterNodes = clusters.map((c) =>
			master(EL.cluster, [uint(EL.timestamp, c.ts), ...c.blocks]),
		);

		const cuePoints = clusters.map((c) =>
			master(EL.cuePoint, [
				uint(EL.cueTime, c.ts, POS_BYTES),
				master(EL.cueTrackPositions, [
					uint(EL.cueTrack, 1),
					uint(EL.cueClusterPosition, 0, POS_BYTES),
				]),
			]),
		);
		const cues = master(EL.cues, cuePoints);

		const info = master(EL.info, [
			uint(EL.timestampScale, 1000000),
			bytes(EL.muxingApp, ascii(APP)),
			bytes(EL.writingApp, ascii(APP)),
			float(EL.duration, durationMs),
		]);

		const tracks = master(EL.tracks, [
			master(EL.trackEntry, [
				uint(EL.trackNumber, 1),
				uint(EL.trackUid, 1),
				uint(EL.trackType, 1),
				uint(EL.flagLacing, 0),
				bytes(EL.codecId, ascii("V_VP8")),
				master(EL.video, [
					uint(EL.pixelWidth, opts.width),
					uint(EL.pixelHeight, opts.height),
					master(EL.colour, [
						uint(EL.matrixCoefficients, 1),
						uint(EL.range, 1),
						uint(EL.transferCharacteristics, 1),
						uint(EL.primaries, 1),
					]),
				]),
			]),
		]);

		const tags = opts.tags?.length
			? master(EL.tags, [
					master(EL.tag, [
						master(EL.targets, []),
						...opts.tags.map((t) =>
							master(EL.simpleTag, [
								bytes(EL.tagName, utf8.encode(t.name)),
								t.binary
									? bytes(EL.tagBinary, t.binary)
									: bytes(EL.tagString, utf8.encode(t.string)),
							]),
						),
					]),
				])
			: null;

		const seekTo = (id) =>
			master(EL.seek, [
				bytes(EL.seekId, idBytes(id)),
				uint(EL.seekPosition, 0, POS_BYTES),
			]);
		const seekHead = master(EL.seekHead, [
			seekTo(EL.info),
			seekTo(EL.tracks),
			...(tags ? [seekTo(EL.tags)] : []),
			seekTo(EL.cues),
		]);

		const ebml = master(EL.ebml, [
			uint(EL.ebmlVersion, 1),
			uint(EL.ebmlReadVersion, 1),
			uint(EL.ebmlMaxIdLength, 4),
			uint(EL.ebmlMaxSizeLength, 8),
			bytes(EL.docType, ascii("webm")),
			uint(EL.docTypeVersion, 2),
			uint(EL.docTypeReadVersion, 2),
		]);

		const body = [
			seekHead,
			info,
			tracks,
			...(tags ? [tags] : []),
			cues,
			...clusterNodes,
		];
		const segment = master(EL.segment, body, SEGMENT_SIZE_BYTES);
		measure(ebml);
		measure(segment);

		const infoPos = seekHead.total;
		const tracksPos = infoPos + info.total;
		const tagsPos = tracksPos + tracks.total;
		const cuesPos = tagsPos + (tags ? tags.total : 0);
		const seeks = seekHead.children;
		seeks[0].children[1].value = infoPos;
		seeks[1].children[1].value = tracksPos;
		if (tags) seeks[2].children[1].value = tagsPos;
		seeks[seeks.length - 1].children[1].value = cuesPos;

		let clusterPos = cuesPos + cues.total;
		for (let i = 0; i < clusterNodes.length; i++) {
			cuePoints[i].children[1].children[1].value = clusterPos;
			clusterPos += clusterNodes[i].total;
		}

		const out = new Uint8Array(ebml.total + segment.total);
		const view = new DataView(out.buffer);
		let pos = 0;

		const putUint = (value, len) => {
			for (let i = len - 1, v = value; i >= 0; i--, v = Math.floor(v / 256))
				out[pos + i] = v % 256;
			pos += len;
		};

		const putVint = (value, len) => {
			putUint(value, len);
			out[pos - len] |= 0x80 >> (len - 1);
		};

		const write = (node) => {
			putUint(node.id, idLength(node.id));
			putVint(node.size, node.sizeLen);
			if (node.k === "m") {
				for (const child of node.children) write(child);
			} else if (node.k === "u") putUint(node.value, node.bytes);
			else if (node.k === "f") {
				view.setFloat64(pos, node.value);
				pos += 8;
			} else if (node.k === "b") {
				out.set(node.data, pos);
				pos += node.data.length;
			} else {
				out[pos] = 0x81;
				view.setInt16(pos + 1, node.offset);
				out[pos + 3] = node.key ? 0x80 : 0x00;
				out.set(new Uint8Array(node.data), pos + 4);
				pos += 4 + node.data.byteLength;
			}
		};

		write(ebml);
		write(segment);

		return { buffer: out.buffer, durationMs };
	}

	const readVint = (u8, pos, keepMarker) => {
		const first = u8[pos];
		let len = 1;
		while (len <= 8 && !(first & (0x80 >> (len - 1)))) len++;
		if (len > 8 || pos + len > u8.length)
			throw new RangeError(`webm: bad vint at ${pos}`);
		let value = keepMarker ? first : first & (0xff >> len);
		let unknown = !keepMarker && value === 0xff >> len;
		for (let i = 1; i < len; i++) {
			value = value * 256 + u8[pos + i];
			unknown &&= u8[pos + i] === 0xff;
		}
		return { value: unknown ? -1 : value, len };
	};

	const header = (u8, pos) => {
		const id = readVint(u8, pos, true);
		const size = readVint(u8, pos + id.len, false);
		return { id: id.value, body: pos + id.len + size.len, size: size.value };
	};

	function* children(u8, start, end, stopAt) {
		for (let pos = start; pos < end; ) {
			const h = header(u8, pos);
			if (h.id === stopAt) return;
			const stop = h.size < 0 ? end : h.body + h.size;
			if (stop > end)
				throw new RangeError(
					`webm: element 0x${h.id.toString(16)} at ${pos} ends past ${end}`,
				);
			yield { id: h.id, body: h.body, end: stop };
			pos = stop;
		}
	}

	const uintAt = (u8, e) => {
		let v = 0;
		for (let i = e.body; i < e.end; i++) v = v * 256 + u8[i];
		return v;
	};

	const floatAt = (u8, e) => {
		const v = new DataView(u8.buffer, u8.byteOffset + e.body, e.end - e.body);
		return e.end - e.body === 4 ? v.getFloat32(0) : v.getFloat64(0);
	};

	function demux(u8, { head = false } = {}) {
		const out = {
			width: 0,
			height: 0,
			durationMs: 0,
			frames: [],
			tags: new Map(),
		};
		let scale = 1;
		let duration = 0;

		const frame = (e, base, key) => {
			const track = readVint(u8, e.body, false);
			const at = e.body + track.len;
			if (at + 3 > e.end)
				throw new RangeError(`webm: short block at ${e.body}`);
			const flags = u8[at + 2];
			if (flags & 0x06)
				throw new RangeError("webm: laced blocks are not supported");
			const offset = (((u8[at] << 8) | u8[at + 1]) << 16) >> 16;
			out.frames.push({
				ts: (base + offset) * scale,
				key: key ?? (flags & 0x80) !== 0,
				data: u8.buffer.slice(u8.byteOffset + at + 3, u8.byteOffset + e.end),
			});
		};

		let seg = header(u8, 0);
		while (seg.id !== EL.segment) {
			if (seg.size < 0)
				throw new RangeError("webm: unknown size before the Segment");
			seg = header(u8, seg.body + seg.size);
		}
		const declared = seg.size < 0 ? u8.length : seg.body + seg.size;
		const end = head ? Math.min(declared, u8.length) : declared;
		if (end > u8.length) throw new RangeError("webm: truncated Segment");

		for (const e of children(u8, seg.body, end, head ? EL.cluster : 0)) {
			if (e.id === EL.info) {
				for (const c of children(u8, e.body, e.end)) {
					if (c.id === EL.timestampScale) scale = uintAt(u8, c) / 1e6;
					else if (c.id === EL.duration) duration = floatAt(u8, c);
				}
			} else if (e.id === EL.tracks) {
				for (const t of children(u8, e.body, e.end)) {
					if (t.id !== EL.trackEntry) continue;
					for (const v of children(u8, t.body, t.end)) {
						if (v.id !== EL.video || out.width) continue;
						for (const p of children(u8, v.body, v.end)) {
							if (p.id === EL.pixelWidth) out.width = uintAt(u8, p);
							else if (p.id === EL.pixelHeight) out.height = uintAt(u8, p);
						}
					}
				}
			} else if (e.id === EL.tags) {
				for (const t of children(u8, e.body, e.end)) {
					if (t.id !== EL.tag) continue;
					for (const s of children(u8, t.body, t.end)) {
						if (s.id !== EL.simpleTag) continue;
						let name = null;
						let value = null;
						for (const c of children(u8, s.body, s.end)) {
							if (c.id === EL.tagName)
								name = fromUtf8.decode(u8.subarray(c.body, c.end));
							else if (c.id === EL.tagString)
								value = fromUtf8.decode(u8.subarray(c.body, c.end));
							else if (c.id === EL.tagBinary) value = u8.slice(c.body, c.end);
						}
						if (name !== null && value !== null) out.tags.set(name, value);
					}
				}
			} else if (e.id === EL.cluster) {
				let base = 0;
				for (const c of children(u8, e.body, e.end)) {
					if (c.id === EL.timestamp) base = uintAt(u8, c);
					else if (c.id === EL.simpleBlock) frame(c, base, null);
					else if (c.id === EL.blockGroup) {
						let block = null;
						let ref = false;
						for (const b of children(u8, c.body, c.end)) {
							if (b.id === EL.block) block = b;
							else if (b.id === EL.referenceBlock) ref = true;
						}
						if (block) frame(block, base, !ref);
					}
				}
			}
		}
		out.durationMs = duration * scale;
		return out;
	}

	root.KcWebm = { mux, demux };
})(self);
