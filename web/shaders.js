export const META = {"geo": {"hd": {"w": 1280, "h": 720, "tw": 160, "lumaRows": 90, "chromaRows": 23, "pw": 320, "ph": 1080, "i420Bytes": 1382400, "tiles": [40, 135]}, "low": {"w": 848, "h": 480, "tw": 106, "lumaRows": 60, "chromaRows": 16, "pw": 212, "ph": 720, "i420Bytes": 610560, "tiles": [27, 90]}, "fhd": {"w": 1920, "h": 1088, "tw": 240, "lumaRows": 136, "chromaRows": 35, "pw": 480, "ph": 1632, "i420Bytes": 3133440, "tiles": [60, 204]}}, "formats": {"p128": {"geo": "hd", "rows": 113, "slotBytes": 289280, "flagWord": 72000}, "low": {"geo": "low", "rows": 76, "slotBytes": 128896, "flagWord": 31800}, "p128_1080": {"geo": "fhd", "rows": 171, "slotBytes": 656640, "flagWord": 163200}}};
export const VS = `#version 300 es
void main() {
	vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;
export const RESAMPLE_2D = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform sampler2D u_src;
uniform vec2 u_size;
uniform vec2 u_org;
uniform vec2 u_step;
uniform vec2 u_s;
uniform float u_flip;
out vec4 o;

float cr(float x) {
	x = abs(x);
	return x < 1.0 ? (1.5 * x - 2.5) * x * x + 1.0 : (x < 2.0 ? ((-0.5 * x + 2.5) * x - 4.0) * x + 2.0 : 0.0);
}
vec2 pair(float a, float lim, float c, float s) {
	float w0 = a + 0.5 < lim ? cr((a + 0.5 - c) / s) : 0.0;
	float w1 = a + 1.5 < lim ? cr((a + 1.5 - c) / s) : 0.0;
	float w = w0 + w1;
	return vec2(a + 0.5 + (w != 0.0 ? w1 / w : 0.0), w);
}

void axis4(float c, float s, out vec2 p[4]) {
	float lA = floor(c - 2.0 * s - 0.5) + 1.0;
	float mA = floor(c - s - 0.5) + 1.0;
	float rA = floor(c + s - 0.5) + 1.0;
	p[0] = pair(lA + 0.0, c - s, c, s);
	p[1] = pair(mA + 0.0, c + s, c, s);
	p[2] = pair(mA + 2.0, c + s, c, s);
	p[3] = pair(rA + 0.0, c + 2.0 * s, c, s);
}
vec3 tap(float x, float y) {
	return texture(u_src, vec2(x, mix(y, u_size.y - y, u_flip)) / u_size).rgb;
}
void main() {
	vec2 c = u_org + gl_FragCoord.xy * u_step;
	vec2 px[4];
	vec2 py[4];
	axis4(c.x, u_s.x, px);
	axis4(c.y, u_s.y, py);
	vec3 acc = vec3(0.0);
	acc += (tap(px[0].x, py[0].x) * px[0].y + tap(px[1].x, py[0].x) * px[1].y + tap(px[2].x, py[0].x) * px[2].y + tap(px[3].x, py[0].x) * px[3].y) * py[0].y;
	acc += (tap(px[0].x, py[1].x) * px[0].y + tap(px[1].x, py[1].x) * px[1].y + tap(px[2].x, py[1].x) * px[2].y + tap(px[3].x, py[1].x) * px[3].y) * py[1].y;
	acc += (tap(px[0].x, py[2].x) * px[0].y + tap(px[1].x, py[2].x) * px[1].y + tap(px[2].x, py[2].x) * px[2].y + tap(px[3].x, py[2].x) * px[3].y) * py[2].y;
	acc += (tap(px[0].x, py[3].x) * px[0].y + tap(px[1].x, py[3].x) * px[1].y + tap(px[2].x, py[3].x) * px[2].y + tap(px[3].x, py[3].x) * px[3].y) * py[3].y;
	vec3 rgb = clamp(acc / ((px[0].y + px[1].y + px[2].y + px[3].y) * (py[0].y + py[1].y + py[2].y + py[3].y)), 0.0, 1.0);
	float yl = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
	o = vec4((16.0 + 219.0 * yl) / 255.0, (128.0 + 224.0 * (rgb.b - yl) / 1.8556) / 255.0, (128.0 + 224.0 * (rgb.r - yl) / 1.5748) / 255.0, 1.0);
}
`;
export const RESAMPLE_H = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform sampler2D u_src;
uniform vec2 u_size;
uniform vec2 u_org;
uniform vec2 u_step;
uniform vec2 u_s;
uniform float u_flip;
out vec4 o;

float cr(float x) {
	x = abs(x);
	return x < 1.0 ? (1.5 * x - 2.5) * x * x + 1.0 : (x < 2.0 ? ((-0.5 * x + 2.5) * x - 4.0) * x + 2.0 : 0.0);
}
vec2 pair(float a, float lim, float c, float s) {
	float w0 = a + 0.5 < lim ? cr((a + 0.5 - c) / s) : 0.0;
	float w1 = a + 1.5 < lim ? cr((a + 1.5 - c) / s) : 0.0;
	float w = w0 + w1;
	return vec2(a + 0.5 + (w != 0.0 ? w1 / w : 0.0), w);
}

void axis7(float c, float s, out vec2 p[7]) {
	float lA = floor(c - 2.0 * s - 0.5) + 1.0;
	float mA = floor(c - s - 0.5) + 1.0;
	float rA = floor(c + s - 0.5) + 1.0;
	p[0] = pair(lA + 0.0, c - s, c, s);
	p[1] = pair(lA + 2.0, c - s, c, s);
	p[2] = pair(mA + 0.0, c + s, c, s);
	p[3] = pair(mA + 2.0, c + s, c, s);
	p[4] = pair(mA + 4.0, c + s, c, s);
	p[5] = pair(rA + 0.0, c + 2.0 * s, c, s);
	p[6] = pair(rA + 2.0, c + 2.0 * s, c, s);
}
void main() {
	float c = u_org.x + gl_FragCoord.x * u_step.x;
	vec2 px[7];
	axis7(c, u_s.x, px);
	float v = mix(gl_FragCoord.y, u_size.y - gl_FragCoord.y, u_flip) / u_size.y;
	vec3 acc = texture(u_src, vec2(px[0].x / u_size.x, v)).rgb * px[0].y + texture(u_src, vec2(px[1].x / u_size.x, v)).rgb * px[1].y + texture(u_src, vec2(px[2].x / u_size.x, v)).rgb * px[2].y + texture(u_src, vec2(px[3].x / u_size.x, v)).rgb * px[3].y + texture(u_src, vec2(px[4].x / u_size.x, v)).rgb * px[4].y + texture(u_src, vec2(px[5].x / u_size.x, v)).rgb * px[5].y + texture(u_src, vec2(px[6].x / u_size.x, v)).rgb * px[6].y;
	o = vec4(clamp(acc / (px[0].y + px[1].y + px[2].y + px[3].y + px[4].y + px[5].y + px[6].y), 0.0, 1.0), 1.0);
}
`;
export const RESAMPLE_V = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform sampler2D u_mid;
uniform vec2 u_size;
uniform vec2 u_org;
uniform vec2 u_step;
uniform vec2 u_s;
out vec4 o;

float cr(float x) {
	x = abs(x);
	return x < 1.0 ? (1.5 * x - 2.5) * x * x + 1.0 : (x < 2.0 ? ((-0.5 * x + 2.5) * x - 4.0) * x + 2.0 : 0.0);
}
vec2 pair(float a, float lim, float c, float s) {
	float w0 = a + 0.5 < lim ? cr((a + 0.5 - c) / s) : 0.0;
	float w1 = a + 1.5 < lim ? cr((a + 1.5 - c) / s) : 0.0;
	float w = w0 + w1;
	return vec2(a + 0.5 + (w != 0.0 ? w1 / w : 0.0), w);
}

void axis7(float c, float s, out vec2 p[7]) {
	float lA = floor(c - 2.0 * s - 0.5) + 1.0;
	float mA = floor(c - s - 0.5) + 1.0;
	float rA = floor(c + s - 0.5) + 1.0;
	p[0] = pair(lA + 0.0, c - s, c, s);
	p[1] = pair(lA + 2.0, c - s, c, s);
	p[2] = pair(mA + 0.0, c + s, c, s);
	p[3] = pair(mA + 2.0, c + s, c, s);
	p[4] = pair(mA + 4.0, c + s, c, s);
	p[5] = pair(rA + 0.0, c + 2.0 * s, c, s);
	p[6] = pair(rA + 2.0, c + 2.0 * s, c, s);
}
void main() {
	float c = u_org.y + gl_FragCoord.y * u_step.y;
	vec2 py[7];
	axis7(c, u_s.y, py);
	float u = gl_FragCoord.x / u_size.x;
	vec3 acc = texture(u_mid, vec2(u, py[0].x / u_size.y)).rgb * py[0].y + texture(u_mid, vec2(u, py[1].x / u_size.y)).rgb * py[1].y + texture(u_mid, vec2(u, py[2].x / u_size.y)).rgb * py[2].y + texture(u_mid, vec2(u, py[3].x / u_size.y)).rgb * py[3].y + texture(u_mid, vec2(u, py[4].x / u_size.y)).rgb * py[4].y + texture(u_mid, vec2(u, py[5].x / u_size.y)).rgb * py[5].y + texture(u_mid, vec2(u, py[6].x / u_size.y)).rgb * py[6].y;
	vec3 rgb = clamp(acc / (py[0].y + py[1].y + py[2].y + py[3].y + py[4].y + py[5].y + py[6].y), 0.0, 1.0);
	float yl = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
	o = vec4((16.0 + 219.0 * yl) / 255.0, (128.0 + 224.0 * (rgb.b - yl) / 1.8556) / 255.0, (128.0 + 224.0 * (rgb.r - yl) / 1.5748) / 255.0, 1.0);
}
`;
export const DUP_SAMPLE = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
uniform sampler2D u_src;
uniform vec2 u_size;
uniform vec2 u_org;
uniform vec2 u_step;
uniform float u_flip;
out vec4 o;
void main() {
	vec2 c = u_org + (floor(gl_FragCoord.xy) * 8.0 + 4.0) * u_step;
	ivec2 s = clamp(ivec2(floor(c)), ivec2(0), ivec2(u_size) - 1);
	s.y = u_flip > 0.5 ? int(u_size.y) - 1 - s.y : s.y;
	o = texelFetch(u_src, s, 0);
}
`;
export const DUP_REDUCE1 = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform sampler2D u_cur;
uniform sampler2D u_prev;
out uint o;
void main() {
	ivec2 g = ivec2(gl_FragCoord.xy) * 8;
	bool d = false;
	if (g.y + 0 < 90) {
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(0, 0), 0), texelFetch(u_prev, g + ivec2(0, 0), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(1, 0), 0), texelFetch(u_prev, g + ivec2(1, 0), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(2, 0), 0), texelFetch(u_prev, g + ivec2(2, 0), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(3, 0), 0), texelFetch(u_prev, g + ivec2(3, 0), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(4, 0), 0), texelFetch(u_prev, g + ivec2(4, 0), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(5, 0), 0), texelFetch(u_prev, g + ivec2(5, 0), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(6, 0), 0), texelFetch(u_prev, g + ivec2(6, 0), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(7, 0), 0), texelFetch(u_prev, g + ivec2(7, 0), 0)));
	}
	if (g.y + 1 < 90) {
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(0, 1), 0), texelFetch(u_prev, g + ivec2(0, 1), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(1, 1), 0), texelFetch(u_prev, g + ivec2(1, 1), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(2, 1), 0), texelFetch(u_prev, g + ivec2(2, 1), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(3, 1), 0), texelFetch(u_prev, g + ivec2(3, 1), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(4, 1), 0), texelFetch(u_prev, g + ivec2(4, 1), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(5, 1), 0), texelFetch(u_prev, g + ivec2(5, 1), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(6, 1), 0), texelFetch(u_prev, g + ivec2(6, 1), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(7, 1), 0), texelFetch(u_prev, g + ivec2(7, 1), 0)));
	}
	if (g.y + 2 < 90) {
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(0, 2), 0), texelFetch(u_prev, g + ivec2(0, 2), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(1, 2), 0), texelFetch(u_prev, g + ivec2(1, 2), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(2, 2), 0), texelFetch(u_prev, g + ivec2(2, 2), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(3, 2), 0), texelFetch(u_prev, g + ivec2(3, 2), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(4, 2), 0), texelFetch(u_prev, g + ivec2(4, 2), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(5, 2), 0), texelFetch(u_prev, g + ivec2(5, 2), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(6, 2), 0), texelFetch(u_prev, g + ivec2(6, 2), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(7, 2), 0), texelFetch(u_prev, g + ivec2(7, 2), 0)));
	}
	if (g.y + 3 < 90) {
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(0, 3), 0), texelFetch(u_prev, g + ivec2(0, 3), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(1, 3), 0), texelFetch(u_prev, g + ivec2(1, 3), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(2, 3), 0), texelFetch(u_prev, g + ivec2(2, 3), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(3, 3), 0), texelFetch(u_prev, g + ivec2(3, 3), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(4, 3), 0), texelFetch(u_prev, g + ivec2(4, 3), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(5, 3), 0), texelFetch(u_prev, g + ivec2(5, 3), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(6, 3), 0), texelFetch(u_prev, g + ivec2(6, 3), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(7, 3), 0), texelFetch(u_prev, g + ivec2(7, 3), 0)));
	}
	if (g.y + 4 < 90) {
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(0, 4), 0), texelFetch(u_prev, g + ivec2(0, 4), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(1, 4), 0), texelFetch(u_prev, g + ivec2(1, 4), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(2, 4), 0), texelFetch(u_prev, g + ivec2(2, 4), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(3, 4), 0), texelFetch(u_prev, g + ivec2(3, 4), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(4, 4), 0), texelFetch(u_prev, g + ivec2(4, 4), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(5, 4), 0), texelFetch(u_prev, g + ivec2(5, 4), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(6, 4), 0), texelFetch(u_prev, g + ivec2(6, 4), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(7, 4), 0), texelFetch(u_prev, g + ivec2(7, 4), 0)));
	}
	if (g.y + 5 < 90) {
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(0, 5), 0), texelFetch(u_prev, g + ivec2(0, 5), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(1, 5), 0), texelFetch(u_prev, g + ivec2(1, 5), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(2, 5), 0), texelFetch(u_prev, g + ivec2(2, 5), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(3, 5), 0), texelFetch(u_prev, g + ivec2(3, 5), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(4, 5), 0), texelFetch(u_prev, g + ivec2(4, 5), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(5, 5), 0), texelFetch(u_prev, g + ivec2(5, 5), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(6, 5), 0), texelFetch(u_prev, g + ivec2(6, 5), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(7, 5), 0), texelFetch(u_prev, g + ivec2(7, 5), 0)));
	}
	if (g.y + 6 < 90) {
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(0, 6), 0), texelFetch(u_prev, g + ivec2(0, 6), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(1, 6), 0), texelFetch(u_prev, g + ivec2(1, 6), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(2, 6), 0), texelFetch(u_prev, g + ivec2(2, 6), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(3, 6), 0), texelFetch(u_prev, g + ivec2(3, 6), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(4, 6), 0), texelFetch(u_prev, g + ivec2(4, 6), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(5, 6), 0), texelFetch(u_prev, g + ivec2(5, 6), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(6, 6), 0), texelFetch(u_prev, g + ivec2(6, 6), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(7, 6), 0), texelFetch(u_prev, g + ivec2(7, 6), 0)));
	}
	if (g.y + 7 < 90) {
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(0, 7), 0), texelFetch(u_prev, g + ivec2(0, 7), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(1, 7), 0), texelFetch(u_prev, g + ivec2(1, 7), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(2, 7), 0), texelFetch(u_prev, g + ivec2(2, 7), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(3, 7), 0), texelFetch(u_prev, g + ivec2(3, 7), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(4, 7), 0), texelFetch(u_prev, g + ivec2(4, 7), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(5, 7), 0), texelFetch(u_prev, g + ivec2(5, 7), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(6, 7), 0), texelFetch(u_prev, g + ivec2(6, 7), 0)));
		d = d || any(notEqual(texelFetch(u_cur, g + ivec2(7, 7), 0), texelFetch(u_prev, g + ivec2(7, 7), 0)));
	}
	o = d ? 1u : 0u;
}
`;
export const DUP_REDUCE2 = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_red;
uniform sampler2D u_src;
uniform float u_flip;
out uint o;
void main() {
	int y = u_flip > 0.5 ? textureSize(u_src, 0).y - 1 : 0;
	bool ui = ivec3(floor(texelFetch(u_src, ivec2(0, y), 0).rgb * 255.0 + 0.5)) == ivec3(255, 0, 255) && ivec3(floor(texelFetch(u_src, ivec2(1, y), 0).rgb * 255.0 + 0.5)) == ivec3(1, 254, 2);
	uint d = 0u;
	d |= texelFetch(u_red, ivec2(0, 0), 0).r | texelFetch(u_red, ivec2(1, 0), 0).r | texelFetch(u_red, ivec2(2, 0), 0).r | texelFetch(u_red, ivec2(3, 0), 0).r | texelFetch(u_red, ivec2(4, 0), 0).r | texelFetch(u_red, ivec2(5, 0), 0).r | texelFetch(u_red, ivec2(6, 0), 0).r | texelFetch(u_red, ivec2(7, 0), 0).r | texelFetch(u_red, ivec2(8, 0), 0).r | texelFetch(u_red, ivec2(9, 0), 0).r | texelFetch(u_red, ivec2(10, 0), 0).r | texelFetch(u_red, ivec2(11, 0), 0).r | texelFetch(u_red, ivec2(12, 0), 0).r | texelFetch(u_red, ivec2(13, 0), 0).r | texelFetch(u_red, ivec2(14, 0), 0).r | texelFetch(u_red, ivec2(15, 0), 0).r | texelFetch(u_red, ivec2(16, 0), 0).r | texelFetch(u_red, ivec2(17, 0), 0).r | texelFetch(u_red, ivec2(18, 0), 0).r | texelFetch(u_red, ivec2(19, 0), 0).r;
	d |= texelFetch(u_red, ivec2(0, 1), 0).r | texelFetch(u_red, ivec2(1, 1), 0).r | texelFetch(u_red, ivec2(2, 1), 0).r | texelFetch(u_red, ivec2(3, 1), 0).r | texelFetch(u_red, ivec2(4, 1), 0).r | texelFetch(u_red, ivec2(5, 1), 0).r | texelFetch(u_red, ivec2(6, 1), 0).r | texelFetch(u_red, ivec2(7, 1), 0).r | texelFetch(u_red, ivec2(8, 1), 0).r | texelFetch(u_red, ivec2(9, 1), 0).r | texelFetch(u_red, ivec2(10, 1), 0).r | texelFetch(u_red, ivec2(11, 1), 0).r | texelFetch(u_red, ivec2(12, 1), 0).r | texelFetch(u_red, ivec2(13, 1), 0).r | texelFetch(u_red, ivec2(14, 1), 0).r | texelFetch(u_red, ivec2(15, 1), 0).r | texelFetch(u_red, ivec2(16, 1), 0).r | texelFetch(u_red, ivec2(17, 1), 0).r | texelFetch(u_red, ivec2(18, 1), 0).r | texelFetch(u_red, ivec2(19, 1), 0).r;
	d |= texelFetch(u_red, ivec2(0, 2), 0).r | texelFetch(u_red, ivec2(1, 2), 0).r | texelFetch(u_red, ivec2(2, 2), 0).r | texelFetch(u_red, ivec2(3, 2), 0).r | texelFetch(u_red, ivec2(4, 2), 0).r | texelFetch(u_red, ivec2(5, 2), 0).r | texelFetch(u_red, ivec2(6, 2), 0).r | texelFetch(u_red, ivec2(7, 2), 0).r | texelFetch(u_red, ivec2(8, 2), 0).r | texelFetch(u_red, ivec2(9, 2), 0).r | texelFetch(u_red, ivec2(10, 2), 0).r | texelFetch(u_red, ivec2(11, 2), 0).r | texelFetch(u_red, ivec2(12, 2), 0).r | texelFetch(u_red, ivec2(13, 2), 0).r | texelFetch(u_red, ivec2(14, 2), 0).r | texelFetch(u_red, ivec2(15, 2), 0).r | texelFetch(u_red, ivec2(16, 2), 0).r | texelFetch(u_red, ivec2(17, 2), 0).r | texelFetch(u_red, ivec2(18, 2), 0).r | texelFetch(u_red, ivec2(19, 2), 0).r;
	d |= texelFetch(u_red, ivec2(0, 3), 0).r | texelFetch(u_red, ivec2(1, 3), 0).r | texelFetch(u_red, ivec2(2, 3), 0).r | texelFetch(u_red, ivec2(3, 3), 0).r | texelFetch(u_red, ivec2(4, 3), 0).r | texelFetch(u_red, ivec2(5, 3), 0).r | texelFetch(u_red, ivec2(6, 3), 0).r | texelFetch(u_red, ivec2(7, 3), 0).r | texelFetch(u_red, ivec2(8, 3), 0).r | texelFetch(u_red, ivec2(9, 3), 0).r | texelFetch(u_red, ivec2(10, 3), 0).r | texelFetch(u_red, ivec2(11, 3), 0).r | texelFetch(u_red, ivec2(12, 3), 0).r | texelFetch(u_red, ivec2(13, 3), 0).r | texelFetch(u_red, ivec2(14, 3), 0).r | texelFetch(u_red, ivec2(15, 3), 0).r | texelFetch(u_red, ivec2(16, 3), 0).r | texelFetch(u_red, ivec2(17, 3), 0).r | texelFetch(u_red, ivec2(18, 3), 0).r | texelFetch(u_red, ivec2(19, 3), 0).r;
	d |= texelFetch(u_red, ivec2(0, 4), 0).r | texelFetch(u_red, ivec2(1, 4), 0).r | texelFetch(u_red, ivec2(2, 4), 0).r | texelFetch(u_red, ivec2(3, 4), 0).r | texelFetch(u_red, ivec2(4, 4), 0).r | texelFetch(u_red, ivec2(5, 4), 0).r | texelFetch(u_red, ivec2(6, 4), 0).r | texelFetch(u_red, ivec2(7, 4), 0).r | texelFetch(u_red, ivec2(8, 4), 0).r | texelFetch(u_red, ivec2(9, 4), 0).r | texelFetch(u_red, ivec2(10, 4), 0).r | texelFetch(u_red, ivec2(11, 4), 0).r | texelFetch(u_red, ivec2(12, 4), 0).r | texelFetch(u_red, ivec2(13, 4), 0).r | texelFetch(u_red, ivec2(14, 4), 0).r | texelFetch(u_red, ivec2(15, 4), 0).r | texelFetch(u_red, ivec2(16, 4), 0).r | texelFetch(u_red, ivec2(17, 4), 0).r | texelFetch(u_red, ivec2(18, 4), 0).r | texelFetch(u_red, ivec2(19, 4), 0).r;
	d |= texelFetch(u_red, ivec2(0, 5), 0).r | texelFetch(u_red, ivec2(1, 5), 0).r | texelFetch(u_red, ivec2(2, 5), 0).r | texelFetch(u_red, ivec2(3, 5), 0).r | texelFetch(u_red, ivec2(4, 5), 0).r | texelFetch(u_red, ivec2(5, 5), 0).r | texelFetch(u_red, ivec2(6, 5), 0).r | texelFetch(u_red, ivec2(7, 5), 0).r | texelFetch(u_red, ivec2(8, 5), 0).r | texelFetch(u_red, ivec2(9, 5), 0).r | texelFetch(u_red, ivec2(10, 5), 0).r | texelFetch(u_red, ivec2(11, 5), 0).r | texelFetch(u_red, ivec2(12, 5), 0).r | texelFetch(u_red, ivec2(13, 5), 0).r | texelFetch(u_red, ivec2(14, 5), 0).r | texelFetch(u_red, ivec2(15, 5), 0).r | texelFetch(u_red, ivec2(16, 5), 0).r | texelFetch(u_red, ivec2(17, 5), 0).r | texelFetch(u_red, ivec2(18, 5), 0).r | texelFetch(u_red, ivec2(19, 5), 0).r;
	d |= texelFetch(u_red, ivec2(0, 6), 0).r | texelFetch(u_red, ivec2(1, 6), 0).r | texelFetch(u_red, ivec2(2, 6), 0).r | texelFetch(u_red, ivec2(3, 6), 0).r | texelFetch(u_red, ivec2(4, 6), 0).r | texelFetch(u_red, ivec2(5, 6), 0).r | texelFetch(u_red, ivec2(6, 6), 0).r | texelFetch(u_red, ivec2(7, 6), 0).r | texelFetch(u_red, ivec2(8, 6), 0).r | texelFetch(u_red, ivec2(9, 6), 0).r | texelFetch(u_red, ivec2(10, 6), 0).r | texelFetch(u_red, ivec2(11, 6), 0).r | texelFetch(u_red, ivec2(12, 6), 0).r | texelFetch(u_red, ivec2(13, 6), 0).r | texelFetch(u_red, ivec2(14, 6), 0).r | texelFetch(u_red, ivec2(15, 6), 0).r | texelFetch(u_red, ivec2(16, 6), 0).r | texelFetch(u_red, ivec2(17, 6), 0).r | texelFetch(u_red, ivec2(18, 6), 0).r | texelFetch(u_red, ivec2(19, 6), 0).r;
	d |= texelFetch(u_red, ivec2(0, 7), 0).r | texelFetch(u_red, ivec2(1, 7), 0).r | texelFetch(u_red, ivec2(2, 7), 0).r | texelFetch(u_red, ivec2(3, 7), 0).r | texelFetch(u_red, ivec2(4, 7), 0).r | texelFetch(u_red, ivec2(5, 7), 0).r | texelFetch(u_red, ivec2(6, 7), 0).r | texelFetch(u_red, ivec2(7, 7), 0).r | texelFetch(u_red, ivec2(8, 7), 0).r | texelFetch(u_red, ivec2(9, 7), 0).r | texelFetch(u_red, ivec2(10, 7), 0).r | texelFetch(u_red, ivec2(11, 7), 0).r | texelFetch(u_red, ivec2(12, 7), 0).r | texelFetch(u_red, ivec2(13, 7), 0).r | texelFetch(u_red, ivec2(14, 7), 0).r | texelFetch(u_red, ivec2(15, 7), 0).r | texelFetch(u_red, ivec2(16, 7), 0).r | texelFetch(u_red, ivec2(17, 7), 0).r | texelFetch(u_red, ivec2(18, 7), 0).r | texelFetch(u_red, ivec2(19, 7), 0).r;
	d |= texelFetch(u_red, ivec2(0, 8), 0).r | texelFetch(u_red, ivec2(1, 8), 0).r | texelFetch(u_red, ivec2(2, 8), 0).r | texelFetch(u_red, ivec2(3, 8), 0).r | texelFetch(u_red, ivec2(4, 8), 0).r | texelFetch(u_red, ivec2(5, 8), 0).r | texelFetch(u_red, ivec2(6, 8), 0).r | texelFetch(u_red, ivec2(7, 8), 0).r | texelFetch(u_red, ivec2(8, 8), 0).r | texelFetch(u_red, ivec2(9, 8), 0).r | texelFetch(u_red, ivec2(10, 8), 0).r | texelFetch(u_red, ivec2(11, 8), 0).r | texelFetch(u_red, ivec2(12, 8), 0).r | texelFetch(u_red, ivec2(13, 8), 0).r | texelFetch(u_red, ivec2(14, 8), 0).r | texelFetch(u_red, ivec2(15, 8), 0).r | texelFetch(u_red, ivec2(16, 8), 0).r | texelFetch(u_red, ivec2(17, 8), 0).r | texelFetch(u_red, ivec2(18, 8), 0).r | texelFetch(u_red, ivec2(19, 8), 0).r;
	d |= texelFetch(u_red, ivec2(0, 9), 0).r | texelFetch(u_red, ivec2(1, 9), 0).r | texelFetch(u_red, ivec2(2, 9), 0).r | texelFetch(u_red, ivec2(3, 9), 0).r | texelFetch(u_red, ivec2(4, 9), 0).r | texelFetch(u_red, ivec2(5, 9), 0).r | texelFetch(u_red, ivec2(6, 9), 0).r | texelFetch(u_red, ivec2(7, 9), 0).r | texelFetch(u_red, ivec2(8, 9), 0).r | texelFetch(u_red, ivec2(9, 9), 0).r | texelFetch(u_red, ivec2(10, 9), 0).r | texelFetch(u_red, ivec2(11, 9), 0).r | texelFetch(u_red, ivec2(12, 9), 0).r | texelFetch(u_red, ivec2(13, 9), 0).r | texelFetch(u_red, ivec2(14, 9), 0).r | texelFetch(u_red, ivec2(15, 9), 0).r | texelFetch(u_red, ivec2(16, 9), 0).r | texelFetch(u_red, ivec2(17, 9), 0).r | texelFetch(u_red, ivec2(18, 9), 0).r | texelFetch(u_red, ivec2(19, 9), 0).r;
	d |= texelFetch(u_red, ivec2(0, 10), 0).r | texelFetch(u_red, ivec2(1, 10), 0).r | texelFetch(u_red, ivec2(2, 10), 0).r | texelFetch(u_red, ivec2(3, 10), 0).r | texelFetch(u_red, ivec2(4, 10), 0).r | texelFetch(u_red, ivec2(5, 10), 0).r | texelFetch(u_red, ivec2(6, 10), 0).r | texelFetch(u_red, ivec2(7, 10), 0).r | texelFetch(u_red, ivec2(8, 10), 0).r | texelFetch(u_red, ivec2(9, 10), 0).r | texelFetch(u_red, ivec2(10, 10), 0).r | texelFetch(u_red, ivec2(11, 10), 0).r | texelFetch(u_red, ivec2(12, 10), 0).r | texelFetch(u_red, ivec2(13, 10), 0).r | texelFetch(u_red, ivec2(14, 10), 0).r | texelFetch(u_red, ivec2(15, 10), 0).r | texelFetch(u_red, ivec2(16, 10), 0).r | texelFetch(u_red, ivec2(17, 10), 0).r | texelFetch(u_red, ivec2(18, 10), 0).r | texelFetch(u_red, ivec2(19, 10), 0).r;
	d |= texelFetch(u_red, ivec2(0, 11), 0).r | texelFetch(u_red, ivec2(1, 11), 0).r | texelFetch(u_red, ivec2(2, 11), 0).r | texelFetch(u_red, ivec2(3, 11), 0).r | texelFetch(u_red, ivec2(4, 11), 0).r | texelFetch(u_red, ivec2(5, 11), 0).r | texelFetch(u_red, ivec2(6, 11), 0).r | texelFetch(u_red, ivec2(7, 11), 0).r | texelFetch(u_red, ivec2(8, 11), 0).r | texelFetch(u_red, ivec2(9, 11), 0).r | texelFetch(u_red, ivec2(10, 11), 0).r | texelFetch(u_red, ivec2(11, 11), 0).r | texelFetch(u_red, ivec2(12, 11), 0).r | texelFetch(u_red, ivec2(13, 11), 0).r | texelFetch(u_red, ivec2(14, 11), 0).r | texelFetch(u_red, ivec2(15, 11), 0).r | texelFetch(u_red, ivec2(16, 11), 0).r | texelFetch(u_red, ivec2(17, 11), 0).r | texelFetch(u_red, ivec2(18, 11), 0).r | texelFetch(u_red, ivec2(19, 11), 0).r;
	o = ui ? 2u : (d == 0u ? 1u : 0u);
}
`;
export const SENTINEL = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform sampler2D u_src;
uniform float u_flip;
out uint o;
void main() {
	int y = u_flip > 0.5 ? textureSize(u_src, 0).y - 1 : 0;
	bool ui = ivec3(floor(texelFetch(u_src, ivec2(0, y), 0).rgb * 255.0 + 0.5)) == ivec3(255, 0, 255) && ivec3(floor(texelFetch(u_src, ivec2(1, y), 0).rgb * 255.0 + 0.5)) == ivec3(1, 254, 2);
	o = ui ? 2u : 0u;
}
`;
export const PATTERN = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
uniform vec2 u_size;
uniform float u_frame;
out vec4 o;
float hash(vec3 p) {
	p = fract(p * vec3(0.1031, 0.1030, 0.0973));
	p += dot(p, p.yzx + 33.33);
	return fract((p.x + p.y) * p.z);
}
void main() {
	vec2 q = floor(gl_FragCoord.xy);
	vec2 uv = q / u_size;
	float t = u_frame;
	vec3 c = vec3(0.35 + 0.3 * sin(uv.x * 9.0 + t * 0.07), 0.4 + 0.25 * sin(uv.y * 7.0 - t * 0.05), 0.5 + 0.3 * sin((uv.x + uv.y) * 5.0 + t * 0.03));
	vec2 m = q + vec2(t * 2.3, t * 1.1);
	c += 0.18 * vec3(step(0.5, fract(m.x / 24.0)) * step(0.5, fract(m.y / 24.0)));
	vec2 bar = q - vec2(0.5 * u_size.x + 0.3 * u_size.x * sin(t * 0.05), 0.5 * u_size.y);
	c = mix(c, vec3(0.9, 0.15, 0.1), step(abs(bar.x * 0.8 + bar.y * 0.6), 18.0) * step(length(bar), 0.3 * u_size.y));
	if (uv.x > 0.7 && uv.y > 0.7) {
		c = vec3(hash(vec3(q, floor(t))), hash(vec3(q.yx, floor(t) + 7.0)), hash(vec3(q, floor(t) + 13.0)));
	}
	if (uv.x < 0.3 && uv.y < 0.3) {
		c = vec3(0.2 + 0.6 * step(0.5, fract(q.x / 7.0)), 0.3 + 0.4 * fract(q.y / 37.0), 0.25);
	}
	o = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;
export const GEO = {
	hd: {
		cas: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
uniform usampler2D u_ref;
uniform float u_n;
out vec4 o;
vec4 px(ivec2 p) {
	uvec2 w = texelFetch(u_ref, ivec2(p.x >> 1, p.y), 0).xy;
	return vec4((uvec4((p.x & 1) == 0 ? w.x : w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u) / 255.0;
}
vec4 sharpen(vec4 x, vec4 up, vec4 dn, vec4 lf, vec4 rt) {
	vec4 lo = min(x, min(min(up, dn), min(lf, rt)));
	vec4 hi = max(x, max(max(up, dn), max(lf, rt)));
	vec4 w = -0.2 * u_n * sqrt(clamp(min(lo, 1.0 - hi) / max(hi, 0.0001), 0.0, 1.0));
	return clamp((x + w * (up + dn + lf + rt)) / (1.0 + 4.0 * w), 0.0, 1.0);
}
void main() {
	ivec2 f = ivec2(gl_FragCoord.xy);
	vec4 x = px(f);
	if (f.y >= 720) {
		o = x;
		return;
	}
	vec4 up = px(ivec2(f.x, max(f.y - 1, 0)));
	vec4 dn = px(ivec2(f.x, min(f.y + 1, 719)));
	float l = f.x > 0 ? px(ivec2(f.x - 1, f.y)).a : x.r;
	float r = f.x < 319 ? px(ivec2(f.x + 1, f.y)).r : x.a;
	o = sharpen(x, up, dn, vec4(l, x.rgb), vec4(x.gba, r));
}
`,
		compare: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_a;
uniform usampler2D u_b;
out vec4 o;
void main() {
	ivec2 t = ivec2(gl_FragCoord.xy) * ivec2(4, 8);
	bool d = false;
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 0), 0).xy, texelFetch(u_b, t + ivec2(0, 0), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 0), 0).xy, texelFetch(u_b, t + ivec2(1, 0), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 0), 0).xy, texelFetch(u_b, t + ivec2(2, 0), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 0), 0).xy, texelFetch(u_b, t + ivec2(3, 0), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 1), 0).xy, texelFetch(u_b, t + ivec2(0, 1), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 1), 0).xy, texelFetch(u_b, t + ivec2(1, 1), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 1), 0).xy, texelFetch(u_b, t + ivec2(2, 1), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 1), 0).xy, texelFetch(u_b, t + ivec2(3, 1), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 2), 0).xy, texelFetch(u_b, t + ivec2(0, 2), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 2), 0).xy, texelFetch(u_b, t + ivec2(1, 2), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 2), 0).xy, texelFetch(u_b, t + ivec2(2, 2), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 2), 0).xy, texelFetch(u_b, t + ivec2(3, 2), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 3), 0).xy, texelFetch(u_b, t + ivec2(0, 3), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 3), 0).xy, texelFetch(u_b, t + ivec2(1, 3), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 3), 0).xy, texelFetch(u_b, t + ivec2(2, 3), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 3), 0).xy, texelFetch(u_b, t + ivec2(3, 3), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 4), 0).xy, texelFetch(u_b, t + ivec2(0, 4), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 4), 0).xy, texelFetch(u_b, t + ivec2(1, 4), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 4), 0).xy, texelFetch(u_b, t + ivec2(2, 4), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 4), 0).xy, texelFetch(u_b, t + ivec2(3, 4), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 5), 0).xy, texelFetch(u_b, t + ivec2(0, 5), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 5), 0).xy, texelFetch(u_b, t + ivec2(1, 5), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 5), 0).xy, texelFetch(u_b, t + ivec2(2, 5), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 5), 0).xy, texelFetch(u_b, t + ivec2(3, 5), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 6), 0).xy, texelFetch(u_b, t + ivec2(0, 6), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 6), 0).xy, texelFetch(u_b, t + ivec2(1, 6), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 6), 0).xy, texelFetch(u_b, t + ivec2(2, 6), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 6), 0).xy, texelFetch(u_b, t + ivec2(3, 6), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 7), 0).xy, texelFetch(u_b, t + ivec2(0, 7), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 7), 0).xy, texelFetch(u_b, t + ivec2(1, 7), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 7), 0).xy, texelFetch(u_b, t + ivec2(2, 7), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 7), 0).xy, texelFetch(u_b, t + ivec2(3, 7), 0).xy));
	o = vec4(d ? 1.0 : 0.0, 0.0, 0.0, 0.0);
}
`,
		i420: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
uniform sampler2D u_ycc;
out uvec4 o;
uint lum(ivec2 p) {
	return uint((510 * int(round(texelFetch(u_ycc, p, 0).r * 1023.0)) + 1023) / 2046);
}
uvec2 chr(ivec2 p) {
	ivec2 k = ivec2(round(texelFetch(u_ycc, p, 0).gb * 1023.0)) + ivec2(round(texelFetch(u_ycc, p + ivec2(1, 0), 0).gb * 1023.0))
		+ ivec2(round(texelFetch(u_ycc, p + ivec2(0, 1), 0).gb * 1023.0)) + ivec2(round(texelFetch(u_ycc, p + ivec2(1, 1), 0).gb * 1023.0));
	return uvec2((k * 255 + 2046) / 4092);
}
uint pk(uint a, uint b, uint c, uint d) {
	return a | (b << 8u) | (c << 16u) | (d << 24u);
}
void main() {
	ivec2 f = ivec2(gl_FragCoord.xy);
	if (f.y < 720) {
		ivec2 p = ivec2(f.x * 8, f.y);
		o = uvec4(pk(lum(p), lum(p + ivec2(1, 0)), lum(p + ivec2(2, 0)), lum(p + ivec2(3, 0))),
			pk(lum(p + ivec2(4, 0)), lum(p + ivec2(5, 0)), lum(p + ivec2(6, 0)), lum(p + ivec2(7, 0))), 0u, 0u);
		return;
	}
	ivec2 p = ivec2(f.x * 8, (f.y - 720) * 2);
	uvec2 a = chr(p);
	uvec2 b = chr(p + ivec2(2, 0));
	uvec2 c = chr(p + ivec2(4, 0));
	uvec2 d = chr(p + ivec2(6, 0));
	o = uvec4(pk(a.x, b.x, c.x, d.x), pk(a.y, b.y, c.y, d.y), 0u, 0u);
}
`,
	},
	low: {
		cas: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
uniform usampler2D u_ref;
uniform float u_n;
out vec4 o;
vec4 px(ivec2 p) {
	uvec2 w = texelFetch(u_ref, ivec2(p.x >> 1, p.y), 0).xy;
	return vec4((uvec4((p.x & 1) == 0 ? w.x : w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u) / 255.0;
}
vec4 sharpen(vec4 x, vec4 up, vec4 dn, vec4 lf, vec4 rt) {
	vec4 lo = min(x, min(min(up, dn), min(lf, rt)));
	vec4 hi = max(x, max(max(up, dn), max(lf, rt)));
	vec4 w = -0.2 * u_n * sqrt(clamp(min(lo, 1.0 - hi) / max(hi, 0.0001), 0.0, 1.0));
	return clamp((x + w * (up + dn + lf + rt)) / (1.0 + 4.0 * w), 0.0, 1.0);
}
void main() {
	ivec2 f = ivec2(gl_FragCoord.xy);
	vec4 x = px(f);
	if (f.y >= 480) {
		o = x;
		return;
	}
	vec4 up = px(ivec2(f.x, max(f.y - 1, 0)));
	vec4 dn = px(ivec2(f.x, min(f.y + 1, 479)));
	float l = f.x > 0 ? px(ivec2(f.x - 1, f.y)).a : x.r;
	float r = f.x < 211 ? px(ivec2(f.x + 1, f.y)).r : x.a;
	o = sharpen(x, up, dn, vec4(l, x.rgb), vec4(x.gba, r));
}
`,
		compare: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_a;
uniform usampler2D u_b;
out vec4 o;
void main() {
	ivec2 t = ivec2(gl_FragCoord.xy) * ivec2(4, 8);
	bool d = false;
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 0), 0).xy, texelFetch(u_b, t + ivec2(0, 0), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 0), 0).xy, texelFetch(u_b, t + ivec2(1, 0), 0).xy));
	d = d || (t.x + 2 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(2, 0), 0).xy, texelFetch(u_b, t + ivec2(2, 0), 0).xy)));
	d = d || (t.x + 3 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(3, 0), 0).xy, texelFetch(u_b, t + ivec2(3, 0), 0).xy)));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 1), 0).xy, texelFetch(u_b, t + ivec2(0, 1), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 1), 0).xy, texelFetch(u_b, t + ivec2(1, 1), 0).xy));
	d = d || (t.x + 2 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(2, 1), 0).xy, texelFetch(u_b, t + ivec2(2, 1), 0).xy)));
	d = d || (t.x + 3 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(3, 1), 0).xy, texelFetch(u_b, t + ivec2(3, 1), 0).xy)));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 2), 0).xy, texelFetch(u_b, t + ivec2(0, 2), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 2), 0).xy, texelFetch(u_b, t + ivec2(1, 2), 0).xy));
	d = d || (t.x + 2 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(2, 2), 0).xy, texelFetch(u_b, t + ivec2(2, 2), 0).xy)));
	d = d || (t.x + 3 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(3, 2), 0).xy, texelFetch(u_b, t + ivec2(3, 2), 0).xy)));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 3), 0).xy, texelFetch(u_b, t + ivec2(0, 3), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 3), 0).xy, texelFetch(u_b, t + ivec2(1, 3), 0).xy));
	d = d || (t.x + 2 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(2, 3), 0).xy, texelFetch(u_b, t + ivec2(2, 3), 0).xy)));
	d = d || (t.x + 3 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(3, 3), 0).xy, texelFetch(u_b, t + ivec2(3, 3), 0).xy)));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 4), 0).xy, texelFetch(u_b, t + ivec2(0, 4), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 4), 0).xy, texelFetch(u_b, t + ivec2(1, 4), 0).xy));
	d = d || (t.x + 2 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(2, 4), 0).xy, texelFetch(u_b, t + ivec2(2, 4), 0).xy)));
	d = d || (t.x + 3 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(3, 4), 0).xy, texelFetch(u_b, t + ivec2(3, 4), 0).xy)));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 5), 0).xy, texelFetch(u_b, t + ivec2(0, 5), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 5), 0).xy, texelFetch(u_b, t + ivec2(1, 5), 0).xy));
	d = d || (t.x + 2 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(2, 5), 0).xy, texelFetch(u_b, t + ivec2(2, 5), 0).xy)));
	d = d || (t.x + 3 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(3, 5), 0).xy, texelFetch(u_b, t + ivec2(3, 5), 0).xy)));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 6), 0).xy, texelFetch(u_b, t + ivec2(0, 6), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 6), 0).xy, texelFetch(u_b, t + ivec2(1, 6), 0).xy));
	d = d || (t.x + 2 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(2, 6), 0).xy, texelFetch(u_b, t + ivec2(2, 6), 0).xy)));
	d = d || (t.x + 3 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(3, 6), 0).xy, texelFetch(u_b, t + ivec2(3, 6), 0).xy)));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 7), 0).xy, texelFetch(u_b, t + ivec2(0, 7), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 7), 0).xy, texelFetch(u_b, t + ivec2(1, 7), 0).xy));
	d = d || (t.x + 2 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(2, 7), 0).xy, texelFetch(u_b, t + ivec2(2, 7), 0).xy)));
	d = d || (t.x + 3 < 106 && any(notEqual(texelFetch(u_a, t + ivec2(3, 7), 0).xy, texelFetch(u_b, t + ivec2(3, 7), 0).xy)));
	o = vec4(d ? 1.0 : 0.0, 0.0, 0.0, 0.0);
}
`,
		i420: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
uniform sampler2D u_ycc;
out uvec4 o;
uint lum(ivec2 p) {
	return uint((510 * int(round(texelFetch(u_ycc, p, 0).r * 1023.0)) + 1023) / 2046);
}
uvec2 chr(ivec2 p) {
	ivec2 k = ivec2(round(texelFetch(u_ycc, p, 0).gb * 1023.0)) + ivec2(round(texelFetch(u_ycc, p + ivec2(1, 0), 0).gb * 1023.0))
		+ ivec2(round(texelFetch(u_ycc, p + ivec2(0, 1), 0).gb * 1023.0)) + ivec2(round(texelFetch(u_ycc, p + ivec2(1, 1), 0).gb * 1023.0));
	return uvec2((k * 255 + 2046) / 4092);
}
uint pk(uint a, uint b, uint c, uint d) {
	return a | (b << 8u) | (c << 16u) | (d << 24u);
}
void main() {
	ivec2 f = ivec2(gl_FragCoord.xy);
	if (f.y < 480) {
		ivec2 p = ivec2(f.x * 8, f.y);
		o = uvec4(pk(lum(p), lum(p + ivec2(1, 0)), lum(p + ivec2(2, 0)), lum(p + ivec2(3, 0))),
			pk(lum(p + ivec2(4, 0)), lum(p + ivec2(5, 0)), lum(p + ivec2(6, 0)), lum(p + ivec2(7, 0))), 0u, 0u);
		return;
	}
	ivec2 p = ivec2(f.x * 8, (f.y - 480) * 2);
	uvec2 a = chr(p);
	uvec2 b = chr(p + ivec2(2, 0));
	uvec2 c = chr(p + ivec2(4, 0));
	uvec2 d = chr(p + ivec2(6, 0));
	o = uvec4(pk(a.x, b.x, c.x, d.x), pk(a.y, b.y, c.y, d.y), 0u, 0u);
}
`,
	},
	fhd: {
		cas: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
uniform usampler2D u_ref;
uniform float u_n;
out vec4 o;
vec4 px(ivec2 p) {
	uvec2 w = texelFetch(u_ref, ivec2(p.x >> 1, p.y), 0).xy;
	return vec4((uvec4((p.x & 1) == 0 ? w.x : w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u) / 255.0;
}
vec4 sharpen(vec4 x, vec4 up, vec4 dn, vec4 lf, vec4 rt) {
	vec4 lo = min(x, min(min(up, dn), min(lf, rt)));
	vec4 hi = max(x, max(max(up, dn), max(lf, rt)));
	vec4 w = -0.2 * u_n * sqrt(clamp(min(lo, 1.0 - hi) / max(hi, 0.0001), 0.0, 1.0));
	return clamp((x + w * (up + dn + lf + rt)) / (1.0 + 4.0 * w), 0.0, 1.0);
}
void main() {
	ivec2 f = ivec2(gl_FragCoord.xy);
	vec4 x = px(f);
	if (f.y >= 1088) {
		o = x;
		return;
	}
	vec4 up = px(ivec2(f.x, max(f.y - 1, 0)));
	vec4 dn = px(ivec2(f.x, min(f.y + 1, 1087)));
	float l = f.x > 0 ? px(ivec2(f.x - 1, f.y)).a : x.r;
	float r = f.x < 479 ? px(ivec2(f.x + 1, f.y)).r : x.a;
	o = sharpen(x, up, dn, vec4(l, x.rgb), vec4(x.gba, r));
}
`,
		compare: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_a;
uniform usampler2D u_b;
out vec4 o;
void main() {
	ivec2 t = ivec2(gl_FragCoord.xy) * ivec2(4, 8);
	bool d = false;
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 0), 0).xy, texelFetch(u_b, t + ivec2(0, 0), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 0), 0).xy, texelFetch(u_b, t + ivec2(1, 0), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 0), 0).xy, texelFetch(u_b, t + ivec2(2, 0), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 0), 0).xy, texelFetch(u_b, t + ivec2(3, 0), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 1), 0).xy, texelFetch(u_b, t + ivec2(0, 1), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 1), 0).xy, texelFetch(u_b, t + ivec2(1, 1), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 1), 0).xy, texelFetch(u_b, t + ivec2(2, 1), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 1), 0).xy, texelFetch(u_b, t + ivec2(3, 1), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 2), 0).xy, texelFetch(u_b, t + ivec2(0, 2), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 2), 0).xy, texelFetch(u_b, t + ivec2(1, 2), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 2), 0).xy, texelFetch(u_b, t + ivec2(2, 2), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 2), 0).xy, texelFetch(u_b, t + ivec2(3, 2), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 3), 0).xy, texelFetch(u_b, t + ivec2(0, 3), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 3), 0).xy, texelFetch(u_b, t + ivec2(1, 3), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 3), 0).xy, texelFetch(u_b, t + ivec2(2, 3), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 3), 0).xy, texelFetch(u_b, t + ivec2(3, 3), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 4), 0).xy, texelFetch(u_b, t + ivec2(0, 4), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 4), 0).xy, texelFetch(u_b, t + ivec2(1, 4), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 4), 0).xy, texelFetch(u_b, t + ivec2(2, 4), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 4), 0).xy, texelFetch(u_b, t + ivec2(3, 4), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 5), 0).xy, texelFetch(u_b, t + ivec2(0, 5), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 5), 0).xy, texelFetch(u_b, t + ivec2(1, 5), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 5), 0).xy, texelFetch(u_b, t + ivec2(2, 5), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 5), 0).xy, texelFetch(u_b, t + ivec2(3, 5), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 6), 0).xy, texelFetch(u_b, t + ivec2(0, 6), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 6), 0).xy, texelFetch(u_b, t + ivec2(1, 6), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 6), 0).xy, texelFetch(u_b, t + ivec2(2, 6), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 6), 0).xy, texelFetch(u_b, t + ivec2(3, 6), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(0, 7), 0).xy, texelFetch(u_b, t + ivec2(0, 7), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(1, 7), 0).xy, texelFetch(u_b, t + ivec2(1, 7), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(2, 7), 0).xy, texelFetch(u_b, t + ivec2(2, 7), 0).xy));
	d = d || any(notEqual(texelFetch(u_a, t + ivec2(3, 7), 0).xy, texelFetch(u_b, t + ivec2(3, 7), 0).xy));
	o = vec4(d ? 1.0 : 0.0, 0.0, 0.0, 0.0);
}
`,
		i420: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
uniform sampler2D u_ycc;
out uvec4 o;
uint lum(ivec2 p) {
	return uint((510 * int(round(texelFetch(u_ycc, p, 0).r * 1023.0)) + 1023) / 2046);
}
uvec2 chr(ivec2 p) {
	ivec2 k = ivec2(round(texelFetch(u_ycc, p, 0).gb * 1023.0)) + ivec2(round(texelFetch(u_ycc, p + ivec2(1, 0), 0).gb * 1023.0))
		+ ivec2(round(texelFetch(u_ycc, p + ivec2(0, 1), 0).gb * 1023.0)) + ivec2(round(texelFetch(u_ycc, p + ivec2(1, 1), 0).gb * 1023.0));
	return uvec2((k * 255 + 2046) / 4092);
}
uint pk(uint a, uint b, uint c, uint d) {
	return a | (b << 8u) | (c << 16u) | (d << 24u);
}
void main() {
	ivec2 f = ivec2(gl_FragCoord.xy);
	if (f.y < 1088) {
		ivec2 p = ivec2(f.x * 8, f.y);
		o = uvec4(pk(lum(p), lum(p + ivec2(1, 0)), lum(p + ivec2(2, 0)), lum(p + ivec2(3, 0))),
			pk(lum(p + ivec2(4, 0)), lum(p + ivec2(5, 0)), lum(p + ivec2(6, 0)), lum(p + ivec2(7, 0))), 0u, 0u);
		return;
	}
	ivec2 p = ivec2(f.x * 8, (f.y - 1088) * 2);
	uvec2 a = chr(p);
	uvec2 b = chr(p + ivec2(2, 0));
	uvec2 c = chr(p + ivec2(4, 0));
	uvec2 d = chr(p + ivec2(6, 0));
	o = uvec4(pk(a.x, b.x, c.x, d.x), pk(a.y, b.y, c.y, d.y), 0u, 0u);
}
`,
	},
};
export const FORMAT = {
	p128: {
		packY: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_raw;
uniform usampler2D u_ref;
uniform usampler2D u_dup;
uniform int u_start;
uniform int u_inter;
uniform uint u_seq;
uniform int u_trials;
uniform int u_plane;
uniform int u_planes;
out uvec4 o;
float sc16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 0.125 : 0.198425131) : (e < 3 ? 0.314980262 : 0.5)) : (e < 6 ? (e < 5 ? 0.793700526 : 1.25992105) : (e < 7 ? 2.0 : 3.1748021))) : (e < 12 ? (e < 10 ? (e < 9 ? 5.0396842 : 8.0) : (e < 11 ? 12.6992084 : 20.1587368)) : (e < 14 ? (e < 13 ? 32.0 : 50.7968337) : (e < 15 ? 80.6349472 : 128.0))));
}
float isc16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 8.0 : 5.0396842) : (e < 3 ? 3.1748021 : 2.0)) : (e < 6 ? (e < 5 ? 1.25992105 : 0.793700526) : (e < 7 ? 0.5 : 0.314980262))) : (e < 12 ? (e < 10 ? (e < 9 ? 0.198425131 : 0.125) : (e < 11 ? 0.0787450656 : 0.0496062829)) : (e < 14 ? (e < 13 ? 0.03125 : 0.0196862664) : (e < 15 ? 0.0124015707 : 0.0078125))));
}
float sc15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 0.125 : (e < 2 ? 0.205083839 : 0.336475048)) : (e < 5 ? (e < 4 ? 0.552044757 : 0.905723664) : (e < 6 ? 1.48599429 : 2.43802731))) : (e < 11 ? (e < 9 ? (e < 8 ? 4.0 : 6.56268285) : (e < 10 ? 10.7672015 : 17.6654322)) : (e < 13 ? (e < 12 ? 28.9831573 : 47.5518173) : (e < 14 ? 78.0168739 : 128.0))));
}
float isc15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 8.0 : (e < 2 ? 4.87605462 : 2.97198858)) : (e < 5 ? (e < 4 ? 1.81144733 : 1.10408951) : (e < 6 ? 0.672950096 : 0.410167678))) : (e < 11 ? (e < 9 ? (e < 8 ? 0.25 : 0.152376707) : (e < 10 ? 0.0928746431 : 0.056607729)) : (e < 13 ? (e < 12 ? 0.0345027973 : 0.0210296905) : (e < 14 ? 0.0128177399 : 0.0078125))));
}
void main() {
	ivec2 b = ivec2(gl_FragCoord.xy);
	uvec2 ct0w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 0), 0).xy;
	vec4 ct00 = vec4((uvec4(ct0w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct01 = vec4((uvec4(ct0w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct1w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 1), 0).xy;
	vec4 ct10 = vec4((uvec4(ct1w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct11 = vec4((uvec4(ct1w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct2w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 2), 0).xy;
	vec4 ct20 = vec4((uvec4(ct2w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct21 = vec4((uvec4(ct2w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct3w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 3), 0).xy;
	vec4 ct30 = vec4((uvec4(ct3w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct31 = vec4((uvec4(ct3w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct4w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 4), 0).xy;
	vec4 ct40 = vec4((uvec4(ct4w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct41 = vec4((uvec4(ct4w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct5w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 5), 0).xy;
	vec4 ct50 = vec4((uvec4(ct5w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct51 = vec4((uvec4(ct5w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct6w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 6), 0).xy;
	vec4 ct60 = vec4((uvec4(ct6w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct61 = vec4((uvec4(ct6w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct7w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 7), 0).xy;
	vec4 ct70 = vec4((uvec4(ct7w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct71 = vec4((uvec4(ct7w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 xi00 = ct00 - 0.0;
	vec4 xi01 = ct01 - 0.0;
	vec4 xi10 = ct10 - 0.0;
	vec4 xi11 = ct11 - 0.0;
	vec4 xi20 = ct20 - 0.0;
	vec4 xi21 = ct21 - 0.0;
	vec4 xi30 = ct30 - 0.0;
	vec4 xi31 = ct31 - 0.0;
	vec4 xi40 = ct40 - 0.0;
	vec4 xi41 = ct41 - 0.0;
	vec4 xi50 = ct50 - 0.0;
	vec4 xi51 = ct51 - 0.0;
	vec4 xi60 = ct60 - 0.0;
	vec4 xi61 = ct61 - 0.0;
	vec4 xi70 = ct70 - 0.0;
	vec4 xi71 = ct71 - 0.0;
	uint wi0 = 0u;
	uint wi1 = 0u;
	uint wi2 = 0u;
	uint wi3 = 0u;
	float ierr;
	uint wih;
	{
		vec4 Xe0 = xi00 + xi01.wzyx;
		vec4 Xd0 = xi00 - xi01.wzyx;
		vec4 Xt0a = vec4(dot(Xe0, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd0, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe0, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd0, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt0b = vec4(dot(Xe0, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd0, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe0, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd0, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe1 = xi10 + xi11.wzyx;
		vec4 Xd1 = xi10 - xi11.wzyx;
		vec4 Xt1a = vec4(dot(Xe1, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd1, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe1, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd1, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt1b = vec4(dot(Xe1, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd1, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe1, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd1, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe2 = xi20 + xi21.wzyx;
		vec4 Xd2 = xi20 - xi21.wzyx;
		vec4 Xt2a = vec4(dot(Xe2, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd2, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe2, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd2, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt2b = vec4(dot(Xe2, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd2, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe2, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd2, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe3 = xi30 + xi31.wzyx;
		vec4 Xd3 = xi30 - xi31.wzyx;
		vec4 Xt3a = vec4(dot(Xe3, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd3, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe3, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd3, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt3b = vec4(dot(Xe3, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd3, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe3, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd3, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe4 = xi40 + xi41.wzyx;
		vec4 Xd4 = xi40 - xi41.wzyx;
		vec4 Xt4a = vec4(dot(Xe4, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd4, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe4, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd4, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt4b = vec4(dot(Xe4, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd4, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe4, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd4, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe5 = xi50 + xi51.wzyx;
		vec4 Xd5 = xi50 - xi51.wzyx;
		vec4 Xt5a = vec4(dot(Xe5, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd5, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe5, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd5, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt5b = vec4(dot(Xe5, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd5, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe5, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd5, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe6 = xi60 + xi61.wzyx;
		vec4 Xd6 = xi60 - xi61.wzyx;
		vec4 Xt6a = vec4(dot(Xe6, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd6, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe6, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd6, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt6b = vec4(dot(Xe6, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd6, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe6, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd6, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe7 = xi70 + xi71.wzyx;
		vec4 Xd7 = xi70 - xi71.wzyx;
		vec4 Xt7a = vec4(dot(Xe7, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd7, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe7, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd7, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt7b = vec4(dot(Xe7, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd7, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe7, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd7, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 XE0a = Xt0a + Xt7a;
		vec4 XO0a = Xt0a - Xt7a;
		vec4 XE1a = Xt1a + Xt6a;
		vec4 XO1a = Xt1a - Xt6a;
		vec4 XE2a = Xt2a + Xt5a;
		vec4 XO2a = Xt2a - Xt5a;
		vec4 XE3a = Xt3a + Xt4a;
		vec4 XO3a = Xt3a - Xt4a;
		vec4 XE0b = Xt0b + Xt7b;
		vec4 XO0b = Xt0b - Xt7b;
		vec4 XE1b = Xt1b + Xt6b;
		vec4 XO1b = Xt1b - Xt6b;
		vec4 XE2b = Xt2b + Xt5b;
		vec4 XO2b = Xt2b - Xt5b;
		vec4 XE3b = Xt3b + Xt4b;
		vec4 XO3b = Xt3b - Xt4b;
		vec4 XA0 = 0.353553391 * XE0a + 0.353553391 * XE1a + 0.353553391 * XE2a + 0.353553391 * XE3a;
		vec4 XB0 = 0.353553391 * XE0b + 0.353553391 * XE1b + 0.353553391 * XE2b + 0.353553391 * XE3b;
		vec4 XA1 = 0.49039264 * XO0a + 0.415734806 * XO1a + 0.277785117 * XO2a + 0.097545161 * XO3a;
		vec4 XB1 = 0.49039264 * XO0b + 0.415734806 * XO1b + 0.277785117 * XO2b + 0.097545161 * XO3b;
		vec4 XA2 = 0.461939766 * XE0a + 0.191341716 * XE1a + -0.191341716 * XE2a + -0.461939766 * XE3a;
		vec4 XB2 = 0.461939766 * XE0b + 0.191341716 * XE1b + -0.191341716 * XE2b + -0.461939766 * XE3b;
		vec4 XA3 = 0.415734806 * XO0a + -0.097545161 * XO1a + -0.49039264 * XO2a + -0.277785117 * XO3a;
		vec4 XB3 = 0.415734806 * XO0b + -0.097545161 * XO1b + -0.49039264 * XO2b + -0.277785117 * XO3b;
		vec4 XA4 = 0.353553391 * XE0a + -0.353553391 * XE1a + -0.353553391 * XE2a + 0.353553391 * XE3a;
		vec4 XB4 = 0.353553391 * XE0b + -0.353553391 * XE1b + -0.353553391 * XE2b + 0.353553391 * XE3b;
		vec4 XA5 = 0.277785117 * XO0a + -0.49039264 * XO1a + 0.097545161 * XO2a + 0.415734806 * XO3a;
		vec4 XB5 = 0.277785117 * XO0b + -0.49039264 * XO1b + 0.097545161 * XO2b + 0.415734806 * XO3b;
		vec4 XA6 = 0.191341716 * XE0a + -0.461939766 * XE1a + 0.461939766 * XE2a + -0.191341716 * XE3a;
		vec4 XB6 = 0.191341716 * XE0b + -0.461939766 * XE1b + 0.461939766 * XE2b + -0.191341716 * XE3b;
		vec4 XA7 = 0.097545161 * XO0a + -0.277785117 * XO1a + 0.415734806 * XO2a + -0.49039264 * XO3a;
		vec4 XB7 = 0.097545161 * XO0b + -0.277785117 * XO1b + 0.415734806 * XO2b + -0.49039264 * XO3b;
		float XDC = dot(xi00 + xi01 + xi10 + xi11 + xi20 + xi21 + xi30 + xi31 + xi40 + xi41 + xi50 + xi51 + xi60 + xi61 + xi70 + xi71, vec4(0.125));
		float dq = clamp(floor((XDC - 0.0) * 0.25), 0.0, 511.0);
		float dr = (dq + 0.5) * 4.0 + 0.0 - XDC;
		float nk_i = dot(vec4(XB1.w, XB2.z, XB2.w, XB3.z), vec4(XB1.w, XB2.z, XB2.w, XB3.z)) + dot(vec4(XB3.w, XB4.y, XB4.z, XB4.w), vec4(XB3.w, XB4.y, XB4.z, XB4.w)) + dot(vec4(XB5.y, XB5.z, XB5.w, XA6.w), vec4(XB5.y, XB5.z, XB5.w, XA6.w)) + dot(vec4(XB6.x, XB6.y, XB6.z, XB6.w), vec4(XB6.x, XB6.y, XB6.z, XB6.w)) + dot(vec4(XA7.y, XA7.z, XA7.w, XB7.x), vec4(XA7.y, XA7.z, XA7.w, XB7.x)) + dot(vec4(XB7.y, XB7.z, XB7.w, 0.0), vec4(XB7.y, XB7.z, XB7.w, 0.0));
		vec4 gi0 = vec4(XA0.y, XA1.x, XA2.x, XA1.y);
		vec4 gi1 = vec4(XA0.z, XA0.w, XA1.z, XA2.y);
		vec4 gi2 = vec4(XA3.x, XA4.x, XA3.y, XA2.z);
		vec4 gi3 = vec4(XA1.w, XB0.x, XB0.y, XB1.x);
		vec4 gi4 = vec4(XA2.w, XA3.z, XA4.y, XA5.x);
		vec4 gi5 = vec4(XA4.z, 0.0, 0.0, 0.0);
		vec4 gi6 = vec4(XA6.x, XA5.y, XA3.w, XB2.x);
		vec4 gi7 = vec4(XB1.y, XB0.z, XB0.w, XB1.z);
		vec4 gi8 = vec4(XB2.y, XB3.x, XA4.w, XA5.z);
		vec4 gi9 = vec4(XA6.y, XA7.x, XA6.z, XA5.w);
		vec4 gi10 = vec4(XB4.x, XB3.y, XB5.x, 0.0);
		float en_i = dot(gi0 * vec4(1.76394134, 1.76319768, 1.84226716, 2.12649027), gi0 * vec4(1.76394134, 1.76319768, 1.84226716, 2.12649027)) + dot(gi1 * vec4(1.97097978, 1.92116396, 1.9979069, 1.82644646), gi1 * vec4(1.97097978, 1.92116396, 1.9979069, 1.82644646)) + dot(gi2 * vec4(1.66760053, 2.31989438, 2.51671987, 1.62130112), gi2 * vec4(1.66760053, 2.31989438, 2.51671987, 1.62130112)) + dot(gi3 * vec4(1.86419788, 1.6955513, 2.43456661, 2.61944074), gi3 * vec4(1.86419788, 1.6955513, 2.43456661, 2.61944074)) + dot(gi4 * vec4(2.28034045, 2.11382817, 2.1340319, 2.09534337), gi4 * vec4(2.28034045, 2.11382817, 2.1340319, 2.09534337)) + dot(gi5 * vec4(2.78657341, 0.0, 0.0, 0.0), gi5 * vec4(2.78657341, 0.0, 0.0, 0.0)) + dot(gi6 * vec4(1.9863462, 1.95882157, 1.92152154, 2.10644377), gi6 * vec4(1.9863462, 1.95882157, 1.92152154, 2.10644377)) + dot(gi7 * vec4(2.48800183, 2.2152659, 2.84640717, 2.6643935), gi7 * vec4(2.48800183, 2.2152659, 2.84640717, 2.6643935)) + dot(gi8 * vec4(2.92749782, 2.51595921, 2.39732103, 2.49340593), gi8 * vec4(2.92749782, 2.51595921, 2.39732103, 2.49340593)) + dot(gi9 * vec4(2.68610196, 2.88618172, 2.575844, 2.35532732), gi9 * vec4(2.68610196, 2.88618172, 2.575844, 2.35532732)) + dot(gi10 * vec4(3.01235988, 2.59597854, 2.84418803, 0.0), gi10 * vec4(3.01235988, 2.59597854, 2.84418803, 0.0));
		int nt_i = min(u_trials, 16);
		int lo_i = clamp(int(floor((0.5 * log2(max(en_i * 0.025, 1e-30)) + 1.75) * 1.5 + 0.5)) - (nt_i - 1) / 2, 0, 16 - nt_i);
		float be_i = 1e30;
		int bi_i = 0;
		for (int k = 0; k < nt_i; k++) {
			int e = lo_i + k;
			float s = sc16(e);
			float iv = isc16(e);
			float er = 0.0;
			uint c0 = 0u, c1 = 0u, c2 = 0u, c3 = 0u;
			c0 |= uint(e + 0) << 1u;
			{
				vec4 q = clamp(roundEven(gi0 * (vec4(1.76394134, 1.76319768, 1.84226716, 2.12649027) * iv)), vec4(-32.0, -32.0, -16.0, -16.0), vec4(31.0, 31.0, 15.0, 15.0));
				vec4 d = (q) * (vec4(0.566912278, 0.567151383, 0.542809436, 0.470258441) * s) - gi0;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-32, -32, -16, -16));
				c0 |= v.x << 14u;
				c0 |= v.y << 20u;
				c0 |= v.z << 26u;
				c0 |= v.w << 31u;
				c1 |= v.w >> 1u;
			}
			{
				vec4 q = clamp(roundEven(gi1 * (vec4(1.97097978, 1.92116396, 1.9979069, 1.82644646) * iv)), vec4(-16.0, -8.0, -8.0, -8.0), vec4(15.0, 7.0, 7.0, 7.0));
				vec4 d = (q) * (vec4(0.507361876, 0.520517781, 0.500523823, 0.547511259) * s) - gi1;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-16, -8, -8, -8));
				c1 |= v.x << 4u;
				c1 |= v.y << 9u;
				c1 |= v.z << 13u;
				c1 |= v.w << 17u;
			}
			{
				vec4 q = clamp(roundEven(gi2 * (vec4(1.66760053, 2.31989438, 2.51671987, 1.62130112) * iv)), vec4(-8.0, -8.0, -8.0, -4.0), vec4(7.0, 7.0, 7.0, 3.0));
				vec4 d = (q) * (vec4(0.599663999, 0.431054106, 0.397342593, 0.616788572) * s) - gi2;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-8, -8, -8, -4));
				c1 |= v.x << 21u;
				c1 |= v.y << 25u;
				c1 |= v.z << 29u;
				c2 |= v.z >> 3u;
				c2 |= v.w << 1u;
			}
			{
				vec4 q = clamp(roundEven(gi3 * (vec4(1.86419788, 1.6955513, 2.43456661, 2.61944074) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
				vec4 d = (q) * (vec4(0.53642374, 0.589778676, 0.410750725, 0.38176088) * s) - gi3;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
				c2 |= v.x << 4u;
				c2 |= v.y << 7u;
				c2 |= v.z << 10u;
				c2 |= v.w << 13u;
			}
			{
				vec4 q = clamp(roundEven(gi4 * (vec4(2.28034045, 2.11382817, 2.1340319, 2.09534337) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
				vec4 d = (q) * (vec4(0.438531009, 0.473075349, 0.468596557, 0.477248749) * s) - gi4;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
				c2 |= v.x << 16u;
				c2 |= v.y << 19u;
				c2 |= v.z << 22u;
				c2 |= v.w << 25u;
			}
			{
				vec4 q = clamp(roundEven(gi5 * (vec4(2.78657341, 0.0, 0.0, 0.0) * iv)), vec4(-4.0, 0.0, 0.0, 0.0), vec4(3.0, 0.0, 0.0, 0.0));
				vec4 d = (q) * (vec4(0.358863684, 0.0, 0.0, 0.0) * s) - gi5;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-4, 0, 0, 0));
				c3 |= v.x << 0u;
			}
			{
				vec4 q = clamp(floor(gi6 * (vec4(1.9863462, 1.95882157, 1.92152154, 2.10644377) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.503436912, 0.510511021, 0.520420917, 0.474733773) * s) - gi6;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
				c2 |= v.x << 28u;
				c2 |= v.y << 30u;
				c3 |= v.z << 3u;
				c3 |= v.w << 5u;
			}
			{
				vec4 q = clamp(floor(gi7 * (vec4(2.48800183, 2.2152659, 2.84640717, 2.6643935) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -1.0), vec4(1.0, 1.0, 1.0, 0.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.401928964, 0.451413078, 0.351320082, 0.375319936) * s) - gi7;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -1));
				c3 |= v.x << 7u;
				c3 |= v.y << 9u;
				c3 |= v.z << 11u;
				c3 |= v.w << 13u;
			}
			{
				vec4 q = clamp(floor(gi8 * (vec4(2.92749782, 2.51595921, 2.39732103, 2.49340593) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.341588641, 0.397462723, 0.417132286, 0.401057841) * s) - gi8;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
				c3 |= v.x << 14u;
				c3 |= v.y << 16u;
				c3 |= v.z << 18u;
				c3 |= v.w << 20u;
			}
			{
				vec4 q = clamp(floor(gi9 * (vec4(2.68610196, 2.88618172, 2.575844, 2.35532732) * iv) + 0.0009765625), vec4(-2.0, -2.0, -1.0, -1.0), vec4(1.0, 1.0, 0.0, 0.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.372286687, 0.34647853, 0.388222268, 0.424569439) * s) - gi9;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -1, -1));
				c3 |= v.x << 22u;
				c3 |= v.y << 24u;
				c3 |= v.z << 26u;
				c3 |= v.w << 27u;
			}
			{
				vec4 q = clamp(floor(gi10 * (vec4(3.01235988, 2.59597854, 2.84418803, 0.0) * iv) + 0.0009765625), vec4(-2.0, -1.0, -1.0, 0.0), vec4(1.0, 0.0, 0.0, 0.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.0)) * (vec4(0.331965648, 0.385211196, 0.351594195, 0.0) * s) - gi10;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -1, 0));
				c3 |= v.x << 28u;
				c3 |= v.y << 30u;
				c3 |= v.z << 31u;
			}
			if (er < be_i) {
				be_i = er;
				bi_i = e;
				wi0 = c0;
				wi1 = c1;
				wi2 = c2;
				wi3 = c3;
			}
		}
		ierr = be_i + nk_i + dr * dr;
		wih = (uint(bi_i) << 1u) | (uint(dq) << 5u);
		wi0 |= uint(dq) << 5u;
	}
	uint w0 = wi0;
	uint w1 = wi1;
	uint w2 = wi2;
	uint w3 = wi3;
	if (u_start == 0) {
		if (texelFetch(u_dup, ivec2(0), 0).r != 0u) {
			w0 = 1u;
			w1 = 0u;
			w2 = 0u;
			w3 = 0u;
		} else if (u_inter != 0) {
		uvec2 cu0w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 0), 0).xy;
		vec4 cu00 = vec4((uvec4(cu0w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu01 = vec4((uvec4(cu0w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu1w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 1), 0).xy;
		vec4 cu10 = vec4((uvec4(cu1w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu11 = vec4((uvec4(cu1w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu2w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 2), 0).xy;
		vec4 cu20 = vec4((uvec4(cu2w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu21 = vec4((uvec4(cu2w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu3w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 3), 0).xy;
		vec4 cu30 = vec4((uvec4(cu3w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu31 = vec4((uvec4(cu3w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu4w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 4), 0).xy;
		vec4 cu40 = vec4((uvec4(cu4w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu41 = vec4((uvec4(cu4w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu5w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 5), 0).xy;
		vec4 cu50 = vec4((uvec4(cu5w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu51 = vec4((uvec4(cu5w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu6w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 6), 0).xy;
		vec4 cu60 = vec4((uvec4(cu6w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu61 = vec4((uvec4(cu6w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu7w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 7), 0).xy;
		vec4 cu70 = vec4((uvec4(cu7w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu71 = vec4((uvec4(cu7w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf0w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 0), 0).xy;
		vec4 rf00 = vec4((uvec4(rf0w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf01 = vec4((uvec4(rf0w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf1w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 1), 0).xy;
		vec4 rf10 = vec4((uvec4(rf1w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf11 = vec4((uvec4(rf1w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf2w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 2), 0).xy;
		vec4 rf20 = vec4((uvec4(rf2w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf21 = vec4((uvec4(rf2w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf3w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 3), 0).xy;
		vec4 rf30 = vec4((uvec4(rf3w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf31 = vec4((uvec4(rf3w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf4w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 4), 0).xy;
		vec4 rf40 = vec4((uvec4(rf4w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf41 = vec4((uvec4(rf4w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf5w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 5), 0).xy;
		vec4 rf50 = vec4((uvec4(rf5w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf51 = vec4((uvec4(rf5w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf6w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 6), 0).xy;
		vec4 rf60 = vec4((uvec4(rf6w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf61 = vec4((uvec4(rf6w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf7w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 7), 0).xy;
		vec4 rf70 = vec4((uvec4(rf7w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf71 = vec4((uvec4(rf7w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 xr00 = cu00 - rf00;
		vec4 xr01 = cu01 - rf01;
		vec4 xr10 = cu10 - rf10;
		vec4 xr11 = cu11 - rf11;
		vec4 xr20 = cu20 - rf20;
		vec4 xr21 = cu21 - rf21;
		vec4 xr30 = cu30 - rf30;
		vec4 xr31 = cu31 - rf31;
		vec4 xr40 = cu40 - rf40;
		vec4 xr41 = cu41 - rf41;
		vec4 xr50 = cu50 - rf50;
		vec4 xr51 = cu51 - rf51;
		vec4 xr60 = cu60 - rf60;
		vec4 xr61 = cu61 - rf61;
		vec4 xr70 = cu70 - rf70;
		vec4 xr71 = cu71 - rf71;
		uint wp0 = 0u;
		uint wp1 = 0u;
		uint wp2 = 0u;
		uint wp3 = 0u;
		float perr;
		uint wph;
		{
			vec4 Re0 = xr00 + xr01.wzyx;
			vec4 Rd0 = xr00 - xr01.wzyx;
			vec4 Rt0a = vec4(dot(Re0, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd0, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re0, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd0, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt0b = vec4(dot(Re0, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd0, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re0, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd0, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re1 = xr10 + xr11.wzyx;
			vec4 Rd1 = xr10 - xr11.wzyx;
			vec4 Rt1a = vec4(dot(Re1, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd1, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re1, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd1, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt1b = vec4(dot(Re1, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd1, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re1, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd1, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re2 = xr20 + xr21.wzyx;
			vec4 Rd2 = xr20 - xr21.wzyx;
			vec4 Rt2a = vec4(dot(Re2, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd2, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re2, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd2, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt2b = vec4(dot(Re2, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd2, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re2, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd2, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re3 = xr30 + xr31.wzyx;
			vec4 Rd3 = xr30 - xr31.wzyx;
			vec4 Rt3a = vec4(dot(Re3, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd3, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re3, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd3, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt3b = vec4(dot(Re3, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd3, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re3, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd3, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re4 = xr40 + xr41.wzyx;
			vec4 Rd4 = xr40 - xr41.wzyx;
			vec4 Rt4a = vec4(dot(Re4, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd4, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re4, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd4, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt4b = vec4(dot(Re4, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd4, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re4, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd4, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re5 = xr50 + xr51.wzyx;
			vec4 Rd5 = xr50 - xr51.wzyx;
			vec4 Rt5a = vec4(dot(Re5, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd5, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re5, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd5, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt5b = vec4(dot(Re5, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd5, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re5, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd5, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re6 = xr60 + xr61.wzyx;
			vec4 Rd6 = xr60 - xr61.wzyx;
			vec4 Rt6a = vec4(dot(Re6, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd6, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re6, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd6, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt6b = vec4(dot(Re6, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd6, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re6, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd6, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re7 = xr70 + xr71.wzyx;
			vec4 Rd7 = xr70 - xr71.wzyx;
			vec4 Rt7a = vec4(dot(Re7, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd7, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re7, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd7, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt7b = vec4(dot(Re7, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd7, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re7, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd7, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 RE0a = Rt0a + Rt7a;
			vec4 RO0a = Rt0a - Rt7a;
			vec4 RE1a = Rt1a + Rt6a;
			vec4 RO1a = Rt1a - Rt6a;
			vec4 RE2a = Rt2a + Rt5a;
			vec4 RO2a = Rt2a - Rt5a;
			vec4 RE3a = Rt3a + Rt4a;
			vec4 RO3a = Rt3a - Rt4a;
			vec4 RE0b = Rt0b + Rt7b;
			vec4 RO0b = Rt0b - Rt7b;
			vec4 RE1b = Rt1b + Rt6b;
			vec4 RO1b = Rt1b - Rt6b;
			vec4 RE2b = Rt2b + Rt5b;
			vec4 RO2b = Rt2b - Rt5b;
			vec4 RE3b = Rt3b + Rt4b;
			vec4 RO3b = Rt3b - Rt4b;
			vec4 RA0 = 0.353553391 * RE0a + 0.353553391 * RE1a + 0.353553391 * RE2a + 0.353553391 * RE3a;
			vec4 RB0 = 0.353553391 * RE0b + 0.353553391 * RE1b + 0.353553391 * RE2b + 0.353553391 * RE3b;
			vec4 RA1 = 0.49039264 * RO0a + 0.415734806 * RO1a + 0.277785117 * RO2a + 0.097545161 * RO3a;
			vec4 RB1 = 0.49039264 * RO0b + 0.415734806 * RO1b + 0.277785117 * RO2b + 0.097545161 * RO3b;
			vec4 RA2 = 0.461939766 * RE0a + 0.191341716 * RE1a + -0.191341716 * RE2a + -0.461939766 * RE3a;
			vec4 RB2 = 0.461939766 * RE0b + 0.191341716 * RE1b + -0.191341716 * RE2b + -0.461939766 * RE3b;
			vec4 RA3 = 0.415734806 * RO0a + -0.097545161 * RO1a + -0.49039264 * RO2a + -0.277785117 * RO3a;
			vec4 RB3 = 0.415734806 * RO0b + -0.097545161 * RO1b + -0.49039264 * RO2b + -0.277785117 * RO3b;
			vec4 RA4 = 0.353553391 * RE0a + -0.353553391 * RE1a + -0.353553391 * RE2a + 0.353553391 * RE3a;
			vec4 RB4 = 0.353553391 * RE0b + -0.353553391 * RE1b + -0.353553391 * RE2b + 0.353553391 * RE3b;
			vec4 RA5 = 0.277785117 * RO0a + -0.49039264 * RO1a + 0.097545161 * RO2a + 0.415734806 * RO3a;
			vec4 RB5 = 0.277785117 * RO0b + -0.49039264 * RO1b + 0.097545161 * RO2b + 0.415734806 * RO3b;
			vec4 RA6 = 0.191341716 * RE0a + -0.461939766 * RE1a + 0.461939766 * RE2a + -0.191341716 * RE3a;
			vec4 RB6 = 0.191341716 * RE0b + -0.461939766 * RE1b + 0.461939766 * RE2b + -0.191341716 * RE3b;
			vec4 RA7 = 0.097545161 * RO0a + -0.277785117 * RO1a + 0.415734806 * RO2a + -0.49039264 * RO3a;
			vec4 RB7 = 0.097545161 * RO0b + -0.277785117 * RO1b + 0.415734806 * RO2b + -0.49039264 * RO3b;
			float RDC = dot(xr00 + xr01 + xr10 + xr11 + xr20 + xr21 + xr30 + xr31 + xr40 + xr41 + xr50 + xr51 + xr60 + xr61 + xr70 + xr71, vec4(0.125));
			float nk_p = dot(vec4(RB4.w, RB5.w, RB6.z, RB6.w), vec4(RB4.w, RB5.w, RB6.z, RB6.w)) + dot(vec4(RB7.y, RB7.z, RB7.w, 0.0), vec4(RB7.y, RB7.z, RB7.w, 0.0));
			vec4 gp0 = vec4(RDC, RA0.y, RA1.x, RA2.x);
			vec4 gp1 = vec4(RA1.y, RA0.z, RA0.w, RA1.z);
			vec4 gp2 = vec4(RA2.y, RA3.x, RA2.z, RB0.x);
			vec4 gp3 = vec4(RA4.x, RA3.y, RA1.w, RB0.y);
			vec4 gp4 = vec4(RB1.x, RA2.w, RA3.z, RA4.y);
			vec4 gp5 = vec4(RA5.x, RA6.x, RA5.y, RA4.z);
			vec4 gp6 = vec4(RA3.w, RB2.x, RB1.y, RB0.z);
			vec4 gp7 = vec4(RB0.w, RB1.z, RB2.y, RB3.x);
			vec4 gp8 = vec4(RA4.w, RA5.z, RA6.y, RA7.x);
			vec4 gp9 = vec4(RA7.y, RA6.z, RA5.w, RB4.x);
			vec4 gp10 = vec4(RB3.y, RB2.z, RB1.w, RB2.w);
			vec4 gp11 = vec4(RB3.z, RB4.y, RB5.x, RA6.w);
			vec4 gp12 = vec4(RA7.z, RA7.w, RB6.x, RB5.y);
			vec4 gp13 = vec4(RB4.z, RB3.w, RB5.z, RB6.y);
			vec4 gp14 = vec4(RB7.x, 0.0, 0.0, 0.0);
			float en_p = dot(gp0 * vec4(0.884011144, 1.1029574, 1.25157985, 1.166723), gp0 * vec4(0.884011144, 1.1029574, 1.25157985, 1.166723)) + dot(gp1 * vec4(1.27367558, 1.13946147, 1.53020997, 1.66365766), gp1 * vec4(1.27367558, 1.13946147, 1.53020997, 1.66365766)) + dot(gp2 * vec4(1.58273271, 1.47045606, 1.79821153, 1.78561892), gp2 * vec4(1.58273271, 1.47045606, 1.79821153, 1.78561892)) + dot(gp3 * vec4(1.30722791, 1.38946444, 1.32090613, 1.59203424), gp3 * vec4(1.30722791, 1.38946444, 1.32090613, 1.59203424)) + dot(gp4 * vec4(1.70681714, 1.57983489, 1.52698397, 1.54247064), gp4 * vec4(1.70681714, 1.57983489, 1.52698397, 1.54247064)) + dot(gp5 * vec4(1.50906773, 1.46467751, 1.47781681, 1.95745132), gp5 * vec4(1.50906773, 1.46467751, 1.47781681, 1.95745132)) + dot(gp6 * vec4(1.4686358, 1.55051329, 1.72441183, 1.5426318), gp6 * vec4(1.4686358, 1.55051329, 1.72441183, 1.5426318)) + dot(gp7 * vec4(1.9098, 1.73585687, 2.02583799, 1.83472824), gp7 * vec4(1.9098, 1.73585687, 2.02583799, 1.83472824)) + dot(gp8 * vec4(1.81352312, 1.9005796, 1.95999526, 2.07406197), gp8 * vec4(1.81352312, 1.9005796, 1.95999526, 2.07406197)) + dot(gp9 * vec4(1.97560536, 1.78059542, 1.64263766, 1.66634472), gp9 * vec4(1.97560536, 1.78059542, 1.64263766, 1.66634472)) + dot(gp10 * vec4(1.73272676, 1.64945409, 1.98928688, 1.75077143), gp10 * vec4(1.73272676, 1.64945409, 1.98928688, 1.75077143)) + dot(gp11 * vec4(1.86871728, 1.60760326, 1.9503497, 1.70636307), gp11 * vec4(1.86871728, 1.60760326, 1.9503497, 1.70636307)) + dot(gp12 * vec4(1.92386945, 1.74103665, 1.97497956, 1.90792084), gp12 * vec4(1.92386945, 1.74103665, 1.97497956, 1.90792084)) + dot(gp13 * vec4(2.0884874, 1.91742778, 1.81131109, 1.77894346), gp13 * vec4(2.0884874, 1.91742778, 1.81131109, 1.77894346)) + dot(gp14 * vec4(1.92882875, 0.0, 0.0, 0.0), gp14 * vec4(1.92882875, 0.0, 0.0, 0.0));
			int nt_p = min(u_trials, 15);
			int lo_p = clamp(int(floor((0.5 * log2(max(en_p * 0.0175438596, 1e-30)) + 2.6) * 1.4 + 0.5)) - (nt_p - 1) / 2, 0, 15 - nt_p);
			float be_p = 1e30;
			int bi_p = 0;
			for (int k = 0; k < nt_p; k++) {
				int e = lo_p + k;
				float s = sc15(e);
				float iv = isc15(e);
				float er = 0.0;
				uint c0 = 0u, c1 = 0u, c2 = 0u, c3 = 0u;
				c0 = 1u;
				c0 |= uint(e + 1) << 1u;
				{
					vec4 q = clamp(roundEven(gp0 * (vec4(0.884011144, 1.1029574, 1.25157985, 1.166723) * iv)), vec4(-16.0, -8.0, -8.0, -4.0), vec4(15.0, 7.0, 7.0, 3.0));
					vec4 d = (q) * (vec4(1.13120746, 0.90665333, 0.79899017, 0.857101468) * s) - gp0;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-16, -8, -8, -4));
					c0 |= v.x << 5u;
					c0 |= v.y << 10u;
					c0 |= v.z << 14u;
					c0 |= v.w << 18u;
				}
				{
					vec4 q = clamp(roundEven(gp1 * (vec4(1.27367558, 1.13946147, 1.53020997, 1.66365766) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
					vec4 d = (q) * (vec4(0.785129287, 0.877607563, 0.653505086, 0.601085201) * s) - gp1;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
					c0 |= v.x << 21u;
					c0 |= v.y << 24u;
					c0 |= v.z << 27u;
					c0 |= v.w << 30u;
					c1 |= v.w >> 2u;
				}
				{
					vec4 q = clamp(roundEven(gp2 * (vec4(1.58273271, 1.47045606, 1.79821153, 1.78561892) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
					vec4 d = (q) * (vec4(0.631818621, 0.680061124, 0.556108103, 0.56002991) * s) - gp2;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
					c1 |= v.x << 1u;
					c1 |= v.y << 4u;
					c1 |= v.z << 11u;
					c1 |= v.w << 16u;
				}
				{
					vec4 q = clamp(floor(gp3 * (vec4(1.30722791, 1.38946444, 1.32090613, 1.59203424) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.764977548, 0.71970176, 0.757056068, 0.628127194) * s) - gp3;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c1 |= v.x << 7u;
					c1 |= v.y << 9u;
					c1 |= v.z << 14u;
					c1 |= v.w << 19u;
				}
				{
					vec4 q = clamp(floor(gp4 * (vec4(1.70681714, 1.57983489, 1.52698397, 1.54247064) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.585885844, 0.632977537, 0.654885724, 0.648310559) * s) - gp4;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c1 |= v.x << 21u;
					c1 |= v.y << 23u;
					c1 |= v.z << 25u;
					c1 |= v.w << 27u;
				}
				{
					vec4 q = clamp(floor(gp5 * (vec4(1.50906773, 1.46467751, 1.47781681, 1.95745132) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.662660782, 0.682744151, 0.676673858, 0.510868387) * s) - gp5;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c1 |= v.x << 29u;
					c1 |= v.y << 31u;
					c2 |= v.y >> 1u;
					c2 |= v.z << 1u;
					c2 |= v.w << 3u;
				}
				{
					vec4 q = clamp(floor(gp6 * (vec4(1.4686358, 1.55051329, 1.72441183, 1.5426318) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.680904007, 0.644947714, 0.579907874, 0.648242827) * s) - gp6;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c2 |= v.x << 5u;
					c2 |= v.y << 7u;
					c2 |= v.z << 9u;
					c2 |= v.w << 11u;
				}
				{
					vec4 q = clamp(floor(gp7 * (vec4(1.9098, 1.73585687, 2.02583799, 1.83472824) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.523615038, 0.576084363, 0.493622889, 0.545039847) * s) - gp7;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c2 |= v.x << 13u;
					c2 |= v.y << 15u;
					c2 |= v.z << 17u;
					c2 |= v.w << 19u;
				}
				{
					vec4 q = clamp(floor(gp8 * (vec4(1.81352312, 1.9005796, 1.95999526, 2.07406197) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.551412875, 0.526155285, 0.510205316, 0.482145672) * s) - gp8;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c2 |= v.x << 21u;
					c2 |= v.y << 23u;
					c2 |= v.z << 25u;
					c2 |= v.w << 27u;
				}
				{
					vec4 q = clamp(floor(gp9 * (vec4(1.97560536, 1.78059542, 1.64263766, 1.66634472) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -1.0), vec4(1.0, 1.0, 1.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.506173965, 0.561609891, 0.608776984, 0.600115924) * s) - gp9;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -1));
					c2 |= v.x << 29u;
					c2 |= v.y << 31u;
					c3 |= v.y >> 1u;
					c3 |= v.z << 1u;
					c3 |= v.w << 3u;
				}
				{
					vec4 q = clamp(floor(gp10 * (vec4(1.73272676, 1.64945409, 1.98928688, 1.75077143) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -1.0), vec4(1.0, 1.0, 1.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.577125041, 0.606261189, 0.502692703, 0.571176788) * s) - gp10;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -1));
					c3 |= v.x << 4u;
					c3 |= v.y << 6u;
					c3 |= v.z << 8u;
					c3 |= v.w << 10u;
				}
				{
					vec4 q = clamp(floor(gp11 * (vec4(1.86871728, 1.60760326, 1.9503497, 1.70636307) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.535126428, 0.622044022, 0.512728562, 0.586041749) * s) - gp11;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c3 |= v.x << 11u;
					c3 |= v.y << 13u;
					c3 |= v.z << 15u;
					c3 |= v.w << 17u;
				}
				{
					vec4 q = clamp(floor(gp12 * (vec4(1.92386945, 1.74103665, 1.97497956, 1.90792084) * iv) + 0.0009765625), vec4(-2.0, -1.0, -2.0, -2.0), vec4(1.0, 0.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.51978579, 0.574370447, 0.506334354, 0.524130761) * s) - gp12;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -2, -2));
					c3 |= v.x << 19u;
					c3 |= v.y << 21u;
					c3 |= v.z << 22u;
					c3 |= v.w << 24u;
				}
				{
					vec4 q = clamp(floor(gp13 * (vec4(2.0884874, 1.91742778, 1.81131109, 1.77894346) * iv) + 0.0009765625), vec4(-2.0, -1.0, -1.0, -1.0), vec4(1.0, 0.0, 0.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.478815433, 0.521532028, 0.552086279, 0.562131413) * s) - gp13;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -1, -1));
					c3 |= v.x << 26u;
					c3 |= v.y << 28u;
					c3 |= v.z << 29u;
					c3 |= v.w << 30u;
				}
				{
					vec4 q = clamp(floor(gp14 * (vec4(1.92882875, 0.0, 0.0, 0.0) * iv) + 0.0009765625), vec4(-1.0, 0.0, 0.0, 0.0), vec4(0.0, 0.0, 0.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.0, 0.0, 0.0)) * (vec4(0.518449343, 0.0, 0.0, 0.0) * s) - gp14;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-1, 0, 0, 0));
					c3 |= v.x << 31u;
				}
				if (er < be_p) {
					be_p = er;
					bi_p = e;
					wp0 = c0;
					wp1 = c1;
					wp2 = c2;
					wp3 = c3;
				}
			}
			float es = dot(gp0, gp0) + dot(gp1, gp1) + dot(gp2, gp2) + dot(gp3, gp3) + dot(gp4, gp4) + dot(gp5, gp5) + dot(gp6, gp6) + dot(gp7, gp7) + dot(gp8, gp8) + dot(gp9, gp9) + dot(gp10, gp10) + dot(gp11, gp11) + dot(gp12, gp12) + dot(gp13, gp13) + dot(gp14, gp14);
			if (es <= be_p * 1.1) {
				perr = es + nk_p;
				wph = 1u;
				wp0 = 1u;
				wp1 = 0u;
				wp2 = 0u;
				wp3 = 0u;
			} else {
				perr = be_p + nk_p;
				wph = 1u | (uint(bi_p + 1) << 1u);
			}
		}
		if (perr <= ierr) {
			w0 = wp0;
			w1 = wp1;
			w2 = wp2;
			w3 = wp3;
		}
	}
	}
	o = uvec4(w0, w1, w2, w3);
}
`,
		packC: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_raw;
uniform usampler2D u_ref;
uniform usampler2D u_dup;
uniform int u_start;
uniform int u_inter;
uniform uint u_seq;
uniform int u_trials;
uniform int u_plane;
uniform int u_planes;
out uvec4 o;
float sc16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 0.125 : 0.198425131) : (e < 3 ? 0.314980262 : 0.5)) : (e < 6 ? (e < 5 ? 0.793700526 : 1.25992105) : (e < 7 ? 2.0 : 3.1748021))) : (e < 12 ? (e < 10 ? (e < 9 ? 5.0396842 : 8.0) : (e < 11 ? 12.6992084 : 20.1587368)) : (e < 14 ? (e < 13 ? 32.0 : 50.7968337) : (e < 15 ? 80.6349472 : 128.0))));
}
float isc16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 8.0 : 5.0396842) : (e < 3 ? 3.1748021 : 2.0)) : (e < 6 ? (e < 5 ? 1.25992105 : 0.793700526) : (e < 7 ? 0.5 : 0.314980262))) : (e < 12 ? (e < 10 ? (e < 9 ? 0.198425131 : 0.125) : (e < 11 ? 0.0787450656 : 0.0496062829)) : (e < 14 ? (e < 13 ? 0.03125 : 0.0196862664) : (e < 15 ? 0.0124015707 : 0.0078125))));
}
float sc15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 0.125 : (e < 2 ? 0.205083839 : 0.336475048)) : (e < 5 ? (e < 4 ? 0.552044757 : 0.905723664) : (e < 6 ? 1.48599429 : 2.43802731))) : (e < 11 ? (e < 9 ? (e < 8 ? 4.0 : 6.56268285) : (e < 10 ? 10.7672015 : 17.6654322)) : (e < 13 ? (e < 12 ? 28.9831573 : 47.5518173) : (e < 14 ? 78.0168739 : 128.0))));
}
float isc15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 8.0 : (e < 2 ? 4.87605462 : 2.97198858)) : (e < 5 ? (e < 4 ? 1.81144733 : 1.10408951) : (e < 6 ? 0.672950096 : 0.410167678))) : (e < 11 ? (e < 9 ? (e < 8 ? 0.25 : 0.152376707) : (e < 10 ? 0.0928746431 : 0.056607729)) : (e < 13 ? (e < 12 ? 0.0345027973 : 0.0210296905) : (e < 14 ? 0.0128177399 : 0.0078125))));
}
void main() {
	ivec2 f = ivec2(gl_FragCoord.xy);
	int a = (f.y - 90) * 160 + f.x;
	if (a >= 3600) {
		bool st = u_start != 0;
		o = a == 3600 ? uvec4((st ? 2u : 0u) | (texelFetch(u_dup, ivec2(0), 0).r > (st ? 1u : 0u) ? 1u : 0u), u_seq, 1u, 19267u) : uvec4(0u);
		return;
	}
	ivec2 cb = ivec2(a % 80, a / 80);
	uint q0 = 0u, q1 = 0u, q2 = 0u, q3 = 0u;
	for (int p = 0; p < u_planes; p++) {
		int row0 = p == 0 ? 720 : 900;
		uvec2 ct00w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 0), 0).xy;
		vec4 ct00 = vec4((uvec4(p == 0 ? ct00w.x : ct00w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct01w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 0), 0).xy;
		vec4 ct01 = vec4((uvec4(p == 0 ? ct01w.x : ct01w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct10w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 1), 0).xy;
		vec4 ct10 = vec4((uvec4(p == 0 ? ct10w.x : ct10w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct11w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 1), 0).xy;
		vec4 ct11 = vec4((uvec4(p == 0 ? ct11w.x : ct11w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct20w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 2), 0).xy;
		vec4 ct20 = vec4((uvec4(p == 0 ? ct20w.x : ct20w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct21w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 2), 0).xy;
		vec4 ct21 = vec4((uvec4(p == 0 ? ct21w.x : ct21w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct30w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 3), 0).xy;
		vec4 ct30 = vec4((uvec4(p == 0 ? ct30w.x : ct30w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct31w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 3), 0).xy;
		vec4 ct31 = vec4((uvec4(p == 0 ? ct31w.x : ct31w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct40w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 4), 0).xy;
		vec4 ct40 = vec4((uvec4(p == 0 ? ct40w.x : ct40w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct41w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 4), 0).xy;
		vec4 ct41 = vec4((uvec4(p == 0 ? ct41w.x : ct41w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct50w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 5), 0).xy;
		vec4 ct50 = vec4((uvec4(p == 0 ? ct50w.x : ct50w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct51w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 5), 0).xy;
		vec4 ct51 = vec4((uvec4(p == 0 ? ct51w.x : ct51w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct60w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 6), 0).xy;
		vec4 ct60 = vec4((uvec4(p == 0 ? ct60w.x : ct60w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct61w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 6), 0).xy;
		vec4 ct61 = vec4((uvec4(p == 0 ? ct61w.x : ct61w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct70w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 7), 0).xy;
		vec4 ct70 = vec4((uvec4(p == 0 ? ct70w.x : ct70w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct71w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 7), 0).xy;
		vec4 ct71 = vec4((uvec4(p == 0 ? ct71w.x : ct71w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 xi00 = ct00 - 128.0;
		vec4 xi01 = ct01 - 128.0;
		vec4 xi10 = ct10 - 128.0;
		vec4 xi11 = ct11 - 128.0;
		vec4 xi20 = ct20 - 128.0;
		vec4 xi21 = ct21 - 128.0;
		vec4 xi30 = ct30 - 128.0;
		vec4 xi31 = ct31 - 128.0;
		vec4 xi40 = ct40 - 128.0;
		vec4 xi41 = ct41 - 128.0;
		vec4 xi50 = ct50 - 128.0;
		vec4 xi51 = ct51 - 128.0;
		vec4 xi60 = ct60 - 128.0;
		vec4 xi61 = ct61 - 128.0;
		vec4 xi70 = ct70 - 128.0;
		vec4 xi71 = ct71 - 128.0;
		uint wi0 = 0u;
		uint wi1 = 0u;
		float ierr;
		uint wih;
		{
			vec4 Xe0 = xi00 + xi01.wzyx;
			vec4 Xd0 = xi00 - xi01.wzyx;
			vec4 Xt0a = vec4(dot(Xe0, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd0, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe0, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd0, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt0b = vec4(dot(Xe0, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd0, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe0, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd0, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe1 = xi10 + xi11.wzyx;
			vec4 Xd1 = xi10 - xi11.wzyx;
			vec4 Xt1a = vec4(dot(Xe1, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd1, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe1, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd1, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt1b = vec4(dot(Xe1, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd1, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe1, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd1, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe2 = xi20 + xi21.wzyx;
			vec4 Xd2 = xi20 - xi21.wzyx;
			vec4 Xt2a = vec4(dot(Xe2, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd2, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe2, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd2, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt2b = vec4(dot(Xe2, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd2, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe2, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd2, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe3 = xi30 + xi31.wzyx;
			vec4 Xd3 = xi30 - xi31.wzyx;
			vec4 Xt3a = vec4(dot(Xe3, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd3, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe3, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd3, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt3b = vec4(dot(Xe3, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd3, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe3, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd3, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe4 = xi40 + xi41.wzyx;
			vec4 Xd4 = xi40 - xi41.wzyx;
			vec4 Xt4a = vec4(dot(Xe4, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd4, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe4, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd4, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt4b = vec4(dot(Xe4, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd4, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe4, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd4, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe5 = xi50 + xi51.wzyx;
			vec4 Xd5 = xi50 - xi51.wzyx;
			vec4 Xt5a = vec4(dot(Xe5, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd5, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe5, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd5, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt5b = vec4(dot(Xe5, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd5, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe5, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd5, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe6 = xi60 + xi61.wzyx;
			vec4 Xd6 = xi60 - xi61.wzyx;
			vec4 Xt6a = vec4(dot(Xe6, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd6, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe6, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd6, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt6b = vec4(dot(Xe6, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd6, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe6, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd6, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe7 = xi70 + xi71.wzyx;
			vec4 Xd7 = xi70 - xi71.wzyx;
			vec4 Xt7a = vec4(dot(Xe7, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd7, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe7, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd7, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt7b = vec4(dot(Xe7, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd7, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe7, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd7, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 XE0a = Xt0a + Xt7a;
			vec4 XO0a = Xt0a - Xt7a;
			vec4 XE1a = Xt1a + Xt6a;
			vec4 XO1a = Xt1a - Xt6a;
			vec4 XE2a = Xt2a + Xt5a;
			vec4 XO2a = Xt2a - Xt5a;
			vec4 XE3a = Xt3a + Xt4a;
			vec4 XO3a = Xt3a - Xt4a;
			vec4 XE0b = Xt0b + Xt7b;
			vec4 XO0b = Xt0b - Xt7b;
			vec4 XE1b = Xt1b + Xt6b;
			vec4 XO1b = Xt1b - Xt6b;
			vec4 XE2b = Xt2b + Xt5b;
			vec4 XO2b = Xt2b - Xt5b;
			vec4 XE3b = Xt3b + Xt4b;
			vec4 XO3b = Xt3b - Xt4b;
			vec4 XA0 = 0.353553391 * XE0a + 0.353553391 * XE1a + 0.353553391 * XE2a + 0.353553391 * XE3a;
			vec4 XB0 = 0.353553391 * XE0b + 0.353553391 * XE1b + 0.353553391 * XE2b + 0.353553391 * XE3b;
			vec4 XA1 = 0.49039264 * XO0a + 0.415734806 * XO1a + 0.277785117 * XO2a + 0.097545161 * XO3a;
			vec4 XB1 = 0.49039264 * XO0b + 0.415734806 * XO1b + 0.277785117 * XO2b + 0.097545161 * XO3b;
			vec4 XA2 = 0.461939766 * XE0a + 0.191341716 * XE1a + -0.191341716 * XE2a + -0.461939766 * XE3a;
			vec4 XB2 = 0.461939766 * XE0b + 0.191341716 * XE1b + -0.191341716 * XE2b + -0.461939766 * XE3b;
			vec4 XA3 = 0.415734806 * XO0a + -0.097545161 * XO1a + -0.49039264 * XO2a + -0.277785117 * XO3a;
			vec4 XB3 = 0.415734806 * XO0b + -0.097545161 * XO1b + -0.49039264 * XO2b + -0.277785117 * XO3b;
			vec4 XA4 = 0.353553391 * XE0a + -0.353553391 * XE1a + -0.353553391 * XE2a + 0.353553391 * XE3a;
			vec4 XB4 = 0.353553391 * XE0b + -0.353553391 * XE1b + -0.353553391 * XE2b + 0.353553391 * XE3b;
			vec4 XA5 = 0.277785117 * XO0a + -0.49039264 * XO1a + 0.097545161 * XO2a + 0.415734806 * XO3a;
			vec4 XB5 = 0.277785117 * XO0b + -0.49039264 * XO1b + 0.097545161 * XO2b + 0.415734806 * XO3b;
			vec4 XA6 = 0.191341716 * XE0a + -0.461939766 * XE1a + 0.461939766 * XE2a + -0.191341716 * XE3a;
			vec4 XB6 = 0.191341716 * XE0b + -0.461939766 * XE1b + 0.461939766 * XE2b + -0.191341716 * XE3b;
			vec4 XA7 = 0.097545161 * XO0a + -0.277785117 * XO1a + 0.415734806 * XO2a + -0.49039264 * XO3a;
			vec4 XB7 = 0.097545161 * XO0b + -0.277785117 * XO1b + 0.415734806 * XO2b + -0.49039264 * XO3b;
			float XDC = dot(xi00 + xi01 + xi10 + xi11 + xi20 + xi21 + xi30 + xi31 + xi40 + xi41 + xi50 + xi51 + xi60 + xi61 + xi70 + xi71, vec4(0.125));
			float dq = clamp(floor((XDC - -1024.0) * 0.125), 0.0, 255.0);
			float dr = (dq + 0.5) * 8.0 + -1024.0 - XDC;
			float nk_i = dot(vec4(XB0.w, XB1.y, XB1.z, XB1.w), vec4(XB0.w, XB1.y, XB1.z, XB1.w)) + dot(vec4(XB2.x, XB2.y, XB2.z, XB2.w), vec4(XB2.x, XB2.y, XB2.z, XB2.w)) + dot(vec4(XB3.x, XB3.y, XB3.z, XB3.w), vec4(XB3.x, XB3.y, XB3.z, XB3.w)) + dot(vec4(XA4.w, XB4.x, XB4.y, XB4.z), vec4(XA4.w, XB4.x, XB4.y, XB4.z)) + dot(vec4(XB4.w, XA5.y, XA5.z, XA5.w), vec4(XB4.w, XA5.y, XA5.z, XA5.w)) + dot(vec4(XB5.x, XB5.y, XB5.z, XB5.w), vec4(XB5.x, XB5.y, XB5.z, XB5.w)) + dot(vec4(XA6.y, XA6.z, XA6.w, XB6.x), vec4(XA6.y, XA6.z, XA6.w, XB6.x)) + dot(vec4(XB6.y, XB6.z, XB6.w, XA7.x), vec4(XB6.y, XB6.z, XB6.w, XA7.x)) + dot(vec4(XA7.y, XA7.z, XA7.w, XB7.x), vec4(XA7.y, XA7.z, XA7.w, XB7.x)) + dot(vec4(XB7.y, XB7.z, XB7.w, 0.0), vec4(XB7.y, XB7.z, XB7.w, 0.0));
			vec4 gi0 = vec4(XA0.y, XA1.x, XA2.x, XA1.y);
			vec4 gi1 = vec4(XA0.z, XA0.w, XA1.z, XA2.y);
			vec4 gi2 = vec4(XA3.x, 0.0, 0.0, 0.0);
			vec4 gi3 = vec4(XA4.x, XA3.y, XA2.z, XA1.w);
			vec4 gi4 = vec4(XB0.x, XB0.y, XB1.x, XA2.w);
			vec4 gi5 = vec4(XA3.z, XA4.y, XA5.x, XA6.x);
			vec4 gi6 = vec4(XA4.z, XA3.w, XB0.z, 0.0);
			float en_i = dot(gi0 * vec4(0.848081925, 0.827656159, 0.939414067, 1.02739801), gi0 * vec4(0.848081925, 0.827656159, 0.939414067, 1.02739801)) + dot(gi1 * vec4(0.934374697, 1.43189455, 1.55792429, 1.53762729), gi1 * vec4(0.934374697, 1.43189455, 1.55792429, 1.53762729)) + dot(gi2 * vec4(1.42164511, 0.0, 0.0, 0.0), gi2 * vec4(1.42164511, 0.0, 0.0, 0.0)) + dot(gi3 * vec4(1.22834282, 1.42957593, 1.40667923, 1.45645664), gi3 * vec4(1.22834282, 1.42957593, 1.40667923, 1.45645664)) + dot(gi4 * vec4(1.21190198, 1.63370393, 1.37346314, 1.38804318), gi4 * vec4(1.21190198, 1.63370393, 1.37346314, 1.38804318)) + dot(gi5 * vec4(1.38568676, 1.3307298, 1.63761845, 1.56521866), gi5 * vec4(1.38568676, 1.3307298, 1.63761845, 1.56521866)) + dot(gi6 * vec4(1.64204522, 1.64831488, 1.54242666, 0.0), gi6 * vec4(1.64204522, 1.64831488, 1.54242666, 0.0));
			int nt_i = min(u_trials, 16);
			int lo_i = clamp(int(floor((0.5 * log2(max(en_i * 0.0416666667, 1e-30)) + 2.75) * 1.5 + 0.5)) - (nt_i - 1) / 2, 0, 16 - nt_i);
			float be_i = 1e30;
			int bi_i = 0;
			for (int k = 0; k < nt_i; k++) {
				int e = lo_i + k;
				float s = sc16(e);
				float iv = isc16(e);
				float er = 0.0;
				uint c0 = 0u, c1 = 0u;
				c0 |= uint(e + 0) << 1u;
				{
					vec4 q = clamp(roundEven(gi0 * (vec4(0.848081925, 0.827656159, 0.939414067, 1.02739801) * iv)), vec4(-8.0, -8.0, -4.0, -4.0), vec4(7.0, 7.0, 3.0, 3.0));
					vec4 d = (q) * (vec4(1.17913137, 1.20823121, 1.06449332, 0.973332623) * s) - gi0;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-8, -8, -4, -4));
					c0 |= v.x << 13u;
					c0 |= v.y << 17u;
					c0 |= v.z << 21u;
					c0 |= v.w << 24u;
				}
				{
					vec4 q = clamp(roundEven(gi1 * (vec4(0.934374697, 1.43189455, 1.55792429, 1.53762729) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
					vec4 d = (q) * (vec4(1.07023446, 0.69837545, 0.641879714, 0.65035266) * s) - gi1;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
					c0 |= v.x << 27u;
					c0 |= v.y << 30u;
					c1 |= v.y >> 2u;
					c1 |= v.z << 1u;
					c1 |= v.w << 4u;
				}
				{
					vec4 q = clamp(roundEven(gi2 * (vec4(1.42164511, 0.0, 0.0, 0.0) * iv)), vec4(-4.0, 0.0, 0.0, 0.0), vec4(3.0, 0.0, 0.0, 0.0));
					vec4 d = (q) * (vec4(0.703410429, 0.0, 0.0, 0.0) * s) - gi2;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-4, 0, 0, 0));
					c1 |= v.x << 7u;
				}
				{
					vec4 q = clamp(floor(gi3 * (vec4(1.22834282, 1.42957593, 1.40667923, 1.45645664) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.814104977, 0.699508142, 0.710894123, 0.686597851) * s) - gi3;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c1 |= v.x << 10u;
					c1 |= v.y << 12u;
					c1 |= v.z << 14u;
					c1 |= v.w << 16u;
				}
				{
					vec4 q = clamp(floor(gi4 * (vec4(1.21190198, 1.63370393, 1.37346314, 1.38804318) * iv) + 0.0009765625), vec4(-2.0, -2.0, -1.0, -1.0), vec4(1.0, 1.0, 0.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.825149239, 0.612106014, 0.72808652, 0.720438681) * s) - gi4;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -1, -1));
					c1 |= v.x << 18u;
					c1 |= v.y << 20u;
					c1 |= v.z << 22u;
					c1 |= v.w << 23u;
				}
				{
					vec4 q = clamp(floor(gi5 * (vec4(1.38568676, 1.3307298, 1.63761845, 1.56521866) * iv) + 0.0009765625), vec4(-1.0, -1.0, -2.0, -1.0), vec4(0.0, 0.0, 1.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.721663821, 0.751467354, 0.610642852, 0.638888369) * s) - gi5;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -2, -1));
					c1 |= v.x << 24u;
					c1 |= v.y << 25u;
					c1 |= v.z << 26u;
					c1 |= v.w << 28u;
				}
				{
					vec4 q = clamp(floor(gi6 * (vec4(1.64204522, 1.64831488, 1.54242666, 0.0) * iv) + 0.0009765625), vec4(-1.0, -1.0, -1.0, 0.0), vec4(0.0, 0.0, 0.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.0)) * (vec4(0.608996625, 0.606680199, 0.648329044, 0.0) * s) - gi6;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -1, 0));
					c1 |= v.x << 29u;
					c1 |= v.y << 30u;
					c1 |= v.z << 31u;
				}
				if (er < be_i) {
					be_i = er;
					bi_i = e;
					wi0 = c0;
					wi1 = c1;
				}
			}
			ierr = be_i + nk_i + dr * dr;
			wih = (uint(bi_i) << 1u) | (uint(dq) << 5u);
			wi0 |= uint(dq) << 5u;
		}
		uint w0 = wi0;
		uint w1 = wi1;
		if (u_start == 0) {
			if (texelFetch(u_dup, ivec2(0), 0).r != 0u) {
				w0 = 1u;
				w1 = 0u;
			} else if (u_inter != 0) {
			uvec2 cu00w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 0), 0).xy;
			vec4 cu00 = vec4((uvec4(p == 0 ? cu00w.x : cu00w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu01w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 0), 0).xy;
			vec4 cu01 = vec4((uvec4(p == 0 ? cu01w.x : cu01w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu10w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 1), 0).xy;
			vec4 cu10 = vec4((uvec4(p == 0 ? cu10w.x : cu10w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu11w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 1), 0).xy;
			vec4 cu11 = vec4((uvec4(p == 0 ? cu11w.x : cu11w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu20w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 2), 0).xy;
			vec4 cu20 = vec4((uvec4(p == 0 ? cu20w.x : cu20w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu21w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 2), 0).xy;
			vec4 cu21 = vec4((uvec4(p == 0 ? cu21w.x : cu21w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu30w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 3), 0).xy;
			vec4 cu30 = vec4((uvec4(p == 0 ? cu30w.x : cu30w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu31w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 3), 0).xy;
			vec4 cu31 = vec4((uvec4(p == 0 ? cu31w.x : cu31w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu40w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 4), 0).xy;
			vec4 cu40 = vec4((uvec4(p == 0 ? cu40w.x : cu40w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu41w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 4), 0).xy;
			vec4 cu41 = vec4((uvec4(p == 0 ? cu41w.x : cu41w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu50w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 5), 0).xy;
			vec4 cu50 = vec4((uvec4(p == 0 ? cu50w.x : cu50w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu51w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 5), 0).xy;
			vec4 cu51 = vec4((uvec4(p == 0 ? cu51w.x : cu51w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu60w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 6), 0).xy;
			vec4 cu60 = vec4((uvec4(p == 0 ? cu60w.x : cu60w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu61w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 6), 0).xy;
			vec4 cu61 = vec4((uvec4(p == 0 ? cu61w.x : cu61w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu70w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 720 + cb.y * 8 + 7), 0).xy;
			vec4 cu70 = vec4((uvec4(p == 0 ? cu70w.x : cu70w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu71w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 720 + cb.y * 8 + 7), 0).xy;
			vec4 cu71 = vec4((uvec4(p == 0 ? cu71w.x : cu71w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf0w = texelFetch(u_ref, ivec2(0 + cb.x, row0 + cb.y * 4 + 0), 0).xy;
			vec4 rf00 = vec4((uvec4(rf0w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf01 = vec4((uvec4(rf0w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf1w = texelFetch(u_ref, ivec2(80 + cb.x, row0 + cb.y * 4 + 0), 0).xy;
			vec4 rf10 = vec4((uvec4(rf1w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf11 = vec4((uvec4(rf1w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf2w = texelFetch(u_ref, ivec2(0 + cb.x, row0 + cb.y * 4 + 1), 0).xy;
			vec4 rf20 = vec4((uvec4(rf2w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf21 = vec4((uvec4(rf2w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf3w = texelFetch(u_ref, ivec2(80 + cb.x, row0 + cb.y * 4 + 1), 0).xy;
			vec4 rf30 = vec4((uvec4(rf3w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf31 = vec4((uvec4(rf3w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf4w = texelFetch(u_ref, ivec2(0 + cb.x, row0 + cb.y * 4 + 2), 0).xy;
			vec4 rf40 = vec4((uvec4(rf4w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf41 = vec4((uvec4(rf4w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf5w = texelFetch(u_ref, ivec2(80 + cb.x, row0 + cb.y * 4 + 2), 0).xy;
			vec4 rf50 = vec4((uvec4(rf5w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf51 = vec4((uvec4(rf5w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf6w = texelFetch(u_ref, ivec2(0 + cb.x, row0 + cb.y * 4 + 3), 0).xy;
			vec4 rf60 = vec4((uvec4(rf6w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf61 = vec4((uvec4(rf6w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf7w = texelFetch(u_ref, ivec2(80 + cb.x, row0 + cb.y * 4 + 3), 0).xy;
			vec4 rf70 = vec4((uvec4(rf7w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf71 = vec4((uvec4(rf7w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 xr00 = cu00 - rf00;
			vec4 xr01 = cu01 - rf01;
			vec4 xr10 = cu10 - rf10;
			vec4 xr11 = cu11 - rf11;
			vec4 xr20 = cu20 - rf20;
			vec4 xr21 = cu21 - rf21;
			vec4 xr30 = cu30 - rf30;
			vec4 xr31 = cu31 - rf31;
			vec4 xr40 = cu40 - rf40;
			vec4 xr41 = cu41 - rf41;
			vec4 xr50 = cu50 - rf50;
			vec4 xr51 = cu51 - rf51;
			vec4 xr60 = cu60 - rf60;
			vec4 xr61 = cu61 - rf61;
			vec4 xr70 = cu70 - rf70;
			vec4 xr71 = cu71 - rf71;
			uint wp0 = 0u;
			uint wp1 = 0u;
			float perr;
			uint wph;
			{
				vec4 Re0 = xr00 + xr01.wzyx;
				vec4 Rd0 = xr00 - xr01.wzyx;
				vec4 Rt0a = vec4(dot(Re0, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd0, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re0, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd0, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt0b = vec4(dot(Re0, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd0, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re0, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd0, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re1 = xr10 + xr11.wzyx;
				vec4 Rd1 = xr10 - xr11.wzyx;
				vec4 Rt1a = vec4(dot(Re1, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd1, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re1, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd1, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt1b = vec4(dot(Re1, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd1, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re1, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd1, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re2 = xr20 + xr21.wzyx;
				vec4 Rd2 = xr20 - xr21.wzyx;
				vec4 Rt2a = vec4(dot(Re2, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd2, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re2, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd2, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt2b = vec4(dot(Re2, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd2, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re2, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd2, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re3 = xr30 + xr31.wzyx;
				vec4 Rd3 = xr30 - xr31.wzyx;
				vec4 Rt3a = vec4(dot(Re3, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd3, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re3, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd3, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt3b = vec4(dot(Re3, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd3, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re3, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd3, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re4 = xr40 + xr41.wzyx;
				vec4 Rd4 = xr40 - xr41.wzyx;
				vec4 Rt4a = vec4(dot(Re4, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd4, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re4, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd4, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt4b = vec4(dot(Re4, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd4, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re4, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd4, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re5 = xr50 + xr51.wzyx;
				vec4 Rd5 = xr50 - xr51.wzyx;
				vec4 Rt5a = vec4(dot(Re5, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd5, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re5, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd5, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt5b = vec4(dot(Re5, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd5, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re5, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd5, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re6 = xr60 + xr61.wzyx;
				vec4 Rd6 = xr60 - xr61.wzyx;
				vec4 Rt6a = vec4(dot(Re6, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd6, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re6, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd6, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt6b = vec4(dot(Re6, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd6, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re6, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd6, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re7 = xr70 + xr71.wzyx;
				vec4 Rd7 = xr70 - xr71.wzyx;
				vec4 Rt7a = vec4(dot(Re7, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd7, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re7, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd7, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt7b = vec4(dot(Re7, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd7, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re7, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd7, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 RE0a = Rt0a + Rt7a;
				vec4 RO0a = Rt0a - Rt7a;
				vec4 RE1a = Rt1a + Rt6a;
				vec4 RO1a = Rt1a - Rt6a;
				vec4 RE2a = Rt2a + Rt5a;
				vec4 RO2a = Rt2a - Rt5a;
				vec4 RE3a = Rt3a + Rt4a;
				vec4 RO3a = Rt3a - Rt4a;
				vec4 RE0b = Rt0b + Rt7b;
				vec4 RO0b = Rt0b - Rt7b;
				vec4 RE1b = Rt1b + Rt6b;
				vec4 RO1b = Rt1b - Rt6b;
				vec4 RE2b = Rt2b + Rt5b;
				vec4 RO2b = Rt2b - Rt5b;
				vec4 RE3b = Rt3b + Rt4b;
				vec4 RO3b = Rt3b - Rt4b;
				vec4 RA0 = 0.353553391 * RE0a + 0.353553391 * RE1a + 0.353553391 * RE2a + 0.353553391 * RE3a;
				vec4 RB0 = 0.353553391 * RE0b + 0.353553391 * RE1b + 0.353553391 * RE2b + 0.353553391 * RE3b;
				vec4 RA1 = 0.49039264 * RO0a + 0.415734806 * RO1a + 0.277785117 * RO2a + 0.097545161 * RO3a;
				vec4 RB1 = 0.49039264 * RO0b + 0.415734806 * RO1b + 0.277785117 * RO2b + 0.097545161 * RO3b;
				vec4 RA2 = 0.461939766 * RE0a + 0.191341716 * RE1a + -0.191341716 * RE2a + -0.461939766 * RE3a;
				vec4 RB2 = 0.461939766 * RE0b + 0.191341716 * RE1b + -0.191341716 * RE2b + -0.461939766 * RE3b;
				vec4 RA3 = 0.415734806 * RO0a + -0.097545161 * RO1a + -0.49039264 * RO2a + -0.277785117 * RO3a;
				vec4 RB3 = 0.415734806 * RO0b + -0.097545161 * RO1b + -0.49039264 * RO2b + -0.277785117 * RO3b;
				vec4 RA4 = 0.353553391 * RE0a + -0.353553391 * RE1a + -0.353553391 * RE2a + 0.353553391 * RE3a;
				vec4 RB4 = 0.353553391 * RE0b + -0.353553391 * RE1b + -0.353553391 * RE2b + 0.353553391 * RE3b;
				vec4 RA5 = 0.277785117 * RO0a + -0.49039264 * RO1a + 0.097545161 * RO2a + 0.415734806 * RO3a;
				vec4 RB5 = 0.277785117 * RO0b + -0.49039264 * RO1b + 0.097545161 * RO2b + 0.415734806 * RO3b;
				vec4 RA6 = 0.191341716 * RE0a + -0.461939766 * RE1a + 0.461939766 * RE2a + -0.191341716 * RE3a;
				vec4 RB6 = 0.191341716 * RE0b + -0.461939766 * RE1b + 0.461939766 * RE2b + -0.191341716 * RE3b;
				vec4 RA7 = 0.097545161 * RO0a + -0.277785117 * RO1a + 0.415734806 * RO2a + -0.49039264 * RO3a;
				vec4 RB7 = 0.097545161 * RO0b + -0.277785117 * RO1b + 0.415734806 * RO2b + -0.49039264 * RO3b;
				float RDC = dot(xr00 + xr01 + xr10 + xr11 + xr20 + xr21 + xr30 + xr31 + xr40 + xr41 + xr50 + xr51 + xr60 + xr61 + xr70 + xr71, vec4(0.125));
				float nk_p = dot(vec4(RB1.w, RB2.z, RB2.w, RB3.y), vec4(RB1.w, RB2.z, RB2.w, RB3.y)) + dot(vec4(RB3.z, RB3.w, RB4.x, RB4.y), vec4(RB3.z, RB3.w, RB4.x, RB4.y)) + dot(vec4(RB4.z, RB4.w, RA5.w, RB5.x), vec4(RB4.z, RB4.w, RA5.w, RB5.x)) + dot(vec4(RB5.y, RB5.z, RB5.w, RA6.z), vec4(RB5.y, RB5.z, RB5.w, RA6.z)) + dot(vec4(RA6.w, RB6.x, RB6.y, RB6.z), vec4(RA6.w, RB6.x, RB6.y, RB6.z)) + dot(vec4(RB6.w, RA7.y, RA7.z, RA7.w), vec4(RB6.w, RA7.y, RA7.z, RA7.w)) + dot(vec4(RB7.x, RB7.y, RB7.z, RB7.w), vec4(RB7.x, RB7.y, RB7.z, RB7.w));
				vec4 gp0 = vec4(RDC, RA0.y, RA1.x, RA2.x);
				vec4 gp1 = vec4(RA1.y, RA0.z, 0.0, 0.0);
				vec4 gp2 = vec4(RA0.w, RA1.z, RA2.y, RA3.x);
				vec4 gp3 = vec4(RA4.x, RA3.y, RA2.z, RA1.w);
				vec4 gp4 = vec4(RB0.x, RB0.y, RB1.x, RA2.w);
				vec4 gp5 = vec4(RA3.z, RA4.y, RA5.x, RA6.x);
				vec4 gp6 = vec4(RA5.y, RA4.z, RA3.w, RB2.x);
				vec4 gp7 = vec4(RB1.y, RB0.z, RB0.w, RB1.z);
				vec4 gp8 = vec4(RB2.y, RB3.x, RA4.w, RA5.z);
				vec4 gp9 = vec4(RA6.y, RA7.x, 0.0, 0.0);
				float en_p = dot(gp0 * vec4(1.00106165, 1.3082737, 0.972695251, 1.5041705), gp0 * vec4(1.00106165, 1.3082737, 0.972695251, 1.5041705)) + dot(gp1 * vec4(1.50312224, 1.2799003, 0.0, 0.0), gp1 * vec4(1.50312224, 1.2799003, 0.0, 0.0)) + dot(gp2 * vec4(1.24364219, 1.45654239, 1.50556572, 1.52282375), gp2 * vec4(1.24364219, 1.45654239, 1.50556572, 1.52282375)) + dot(gp3 * vec4(1.65173653, 1.43178131, 1.36007202, 1.33350628), gp3 * vec4(1.65173653, 1.43178131, 1.36007202, 1.33350628)) + dot(gp4 * vec4(1.33227601, 1.30472899, 1.65561981, 1.34258999), gp4 * vec4(1.33227601, 1.30472899, 1.65561981, 1.34258999)) + dot(gp5 * vec4(1.39455058, 1.35210797, 1.62807946, 1.54074582), gp5 * vec4(1.39455058, 1.35210797, 1.62807946, 1.54074582)) + dot(gp6 * vec4(1.35878615, 1.62479133, 1.60677993, 1.53768267), gp6 * vec4(1.35878615, 1.62479133, 1.60677993, 1.53768267)) + dot(gp7 * vec4(1.68871708, 1.30906828, 1.37438101, 1.54717781), gp7 * vec4(1.68871708, 1.30906828, 1.37438101, 1.54717781)) + dot(gp8 * vec4(1.50833318, 1.49064451, 1.51793102, 1.57105452), gp8 * vec4(1.50833318, 1.49064451, 1.51793102, 1.57105452)) + dot(gp9 * vec4(1.61798035, 1.55031714, 0.0, 0.0), gp9 * vec4(1.61798035, 1.55031714, 0.0, 0.0));
				int nt_p = min(u_trials, 15);
				int lo_p = clamp(int(floor((0.5 * log2(max(en_p * 0.0277777778, 1e-30)) + 2.5) * 1.4 + 0.5)) - (nt_p - 1) / 2, 0, 15 - nt_p);
				float be_p = 1e30;
				int bi_p = 0;
				for (int k = 0; k < nt_p; k++) {
					int e = lo_p + k;
					float s = sc15(e);
					float iv = isc15(e);
					float er = 0.0;
					uint c0 = 0u, c1 = 0u;
					c0 = 1u;
					c0 |= uint(e + 1) << 1u;
					{
						vec4 q = clamp(roundEven(gp0 * (vec4(1.00106165, 1.3082737, 0.972695251, 1.5041705) * iv)), vec4(-16.0, -8.0, -4.0, -4.0), vec4(15.0, 7.0, 3.0, 3.0));
						vec4 d = (q) * (vec4(0.998939478, 0.764366047, 1.02807123, 0.664818252) * s) - gp0;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-16, -8, -4, -4));
						c0 |= v.x << 5u;
						c0 |= v.y << 10u;
						c0 |= v.z << 14u;
						c0 |= v.w << 17u;
					}
					{
						vec4 q = clamp(roundEven(gp1 * (vec4(1.50312224, 1.2799003, 0.0, 0.0) * iv)), vec4(-4.0, -4.0, 0.0, 0.0), vec4(3.0, 3.0, 0.0, 0.0));
						vec4 d = (q) * (vec4(0.665281885, 0.781310858, 0.0, 0.0) * s) - gp1;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, 0, 0));
						c0 |= v.x << 20u;
						c0 |= v.y << 23u;
					}
					{
						vec4 q = clamp(floor(gp2 * (vec4(1.24364219, 1.45654239, 1.50556572, 1.52282375) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.804089801, 0.686557432, 0.664202159, 0.656674813) * s) - gp2;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
						c0 |= v.x << 26u;
						c0 |= v.y << 28u;
						c0 |= v.z << 30u;
						c1 |= v.w << 0u;
					}
					{
						vec4 q = clamp(floor(gp3 * (vec4(1.65173653, 1.43178131, 1.36007202, 1.33350628) * iv) + 0.0009765625), vec4(-2.0, -1.0, -1.0, -1.0), vec4(1.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.605423434, 0.698430684, 0.735255183, 0.74990273) * s) - gp3;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -1, -1));
						c1 |= v.x << 2u;
						c1 |= v.y << 4u;
						c1 |= v.z << 5u;
						c1 |= v.w << 6u;
					}
					{
						vec4 q = clamp(floor(gp4 * (vec4(1.33227601, 1.30472899, 1.65561981, 1.34258999) * iv) + 0.0009765625), vec4(-2.0, -1.0, -2.0, -1.0), vec4(1.0, 0.0, 1.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.750595215, 0.766442692, 0.604003402, 0.744829032) * s) - gp4;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -2, -1));
						c1 |= v.x << 7u;
						c1 |= v.y << 9u;
						c1 |= v.z << 10u;
						c1 |= v.w << 12u;
					}
					{
						vec4 q = clamp(floor(gp5 * (vec4(1.39455058, 1.35210797, 1.62807946, 1.54074582) * iv) + 0.0009765625), vec4(-1.0, -1.0, -1.0, -1.0), vec4(0.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.717076896, 0.739585909, 0.614220634, 0.649036321) * s) - gp5;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -1, -1));
						c1 |= v.x << 13u;
						c1 |= v.y << 14u;
						c1 |= v.z << 15u;
						c1 |= v.w << 16u;
					}
					{
						vec4 q = clamp(floor(gp6 * (vec4(1.35878615, 1.62479133, 1.60677993, 1.53768267) * iv) + 0.0009765625), vec4(-1.0, -1.0, -1.0, -1.0), vec4(0.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.73595098, 0.615463648, 0.622362766, 0.650329239) * s) - gp6;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -1, -1));
						c1 |= v.x << 17u;
						c1 |= v.y << 18u;
						c1 |= v.z << 19u;
						c1 |= v.w << 20u;
					}
					{
						vec4 q = clamp(floor(gp7 * (vec4(1.68871708, 1.30906828, 1.37438101, 1.54717781) * iv) + 0.0009765625), vec4(-2.0, -1.0, -1.0, -1.0), vec4(1.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.592165502, 0.763902094, 0.727600272, 0.64633812) * s) - gp7;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -1, -1));
						c1 |= v.x << 21u;
						c1 |= v.y << 23u;
						c1 |= v.z << 24u;
						c1 |= v.w << 25u;
					}
					{
						vec4 q = clamp(floor(gp8 * (vec4(1.50833318, 1.49064451, 1.51793102, 1.57105452) * iv) + 0.0009765625), vec4(-1.0, -1.0, -1.0, -1.0), vec4(0.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.662983495, 0.670850756, 0.658791464, 0.636515146) * s) - gp8;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -1, -1));
						c1 |= v.x << 26u;
						c1 |= v.y << 27u;
						c1 |= v.z << 28u;
						c1 |= v.w << 29u;
					}
					{
						vec4 q = clamp(floor(gp9 * (vec4(1.61798035, 1.55031714, 0.0, 0.0) * iv) + 0.0009765625), vec4(-1.0, -1.0, 0.0, 0.0), vec4(0.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.0, 0.0)) * (vec4(0.618054477, 0.645029312, 0.0, 0.0) * s) - gp9;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, 0, 0));
						c1 |= v.x << 30u;
						c1 |= v.y << 31u;
					}
					if (er < be_p) {
						be_p = er;
						bi_p = e;
						wp0 = c0;
						wp1 = c1;
					}
				}
				float es = dot(gp0, gp0) + dot(gp1, gp1) + dot(gp2, gp2) + dot(gp3, gp3) + dot(gp4, gp4) + dot(gp5, gp5) + dot(gp6, gp6) + dot(gp7, gp7) + dot(gp8, gp8) + dot(gp9, gp9);
				if (es <= be_p * 1.1) {
					perr = es + nk_p;
					wph = 1u;
					wp0 = 1u;
					wp1 = 0u;
				} else {
					perr = be_p + nk_p;
					wph = 1u | (uint(bi_p + 1) << 1u);
				}
			}
			if (perr <= ierr) {
				w0 = wp0;
				w1 = wp1;
			}
		}
		}
		if (p == 0) {
			q0 = w0;
			q1 = w1;
		} else {
			q2 = w0;
			q3 = w1;
		}
	}
	o = uvec4(q0, q1, q2, q3);
}
`,
		decode: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_code;
uniform usampler2D u_ref;
out uvec4 o;
int pe16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? -3 : -3) : (e < 3 ? -2 : -1)) : (e < 6 ? (e < 5 ? -1 : 0) : (e < 7 ? 1 : 1))) : (e < 12 ? (e < 10 ? (e < 9 ? 2 : 3) : (e < 11 ? 3 : 4)) : (e < 14 ? (e < 13 ? 5 : 5) : (e < 15 ? 6 : 7))));
}
int me16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 16384 : 26008) : (e < 3 ? 20643 : 16384)) : (e < 6 ? (e < 5 ? 26008 : 20643) : (e < 7 ? 16384 : 26008))) : (e < 12 ? (e < 10 ? (e < 9 ? 20643 : 16384) : (e < 11 ? 26008 : 20643)) : (e < 14 ? (e < 13 ? 16384 : 26008) : (e < 15 ? 20643 : 16384))));
}
int pe15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? -3 : (e < 2 ? -3 : -2)) : (e < 5 ? (e < 4 ? -1 : -1) : (e < 6 ? 0 : 1))) : (e < 11 ? (e < 9 ? (e < 8 ? 2 : 2) : (e < 10 ? 3 : 4)) : (e < 13 ? (e < 12 ? 4 : 5) : (e < 14 ? 6 : 7))));
}
int me15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 16384 : (e < 2 ? 26881 : 22051)) : (e < 5 ? (e < 4 ? 18089 : 29679) : (e < 6 ? 24347 : 19972))) : (e < 11 ? (e < 9 ? (e < 8 ? 16384 : 26881) : (e < 10 ? 22051 : 18089)) : (e < 13 ? (e < 12 ? 29679 : 24347) : (e < 14 ? 19972 : 16384))));
}
void main() {
	ivec2 f = ivec2(gl_FragCoord.xy);
	uvec2 rw = texelFetch(u_ref, f, 0).xy;
	ivec4 rl = ivec4((uvec4(rw.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	ivec4 rh = ivec4((uvec4(rw.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	ivec4 pix;
	ivec4 pix2;
	int y;
	int bi;
	ivec2 ct;
	bool vp = false;
	if (f.y < 720) {
		ct = ivec2(f.x, f.y >> 3);
		bi = ct.y * 160 + ct.x;
		y = f.y & 7;
	} else {
		vp = f.y >= 900;
		int cy = (f.y - (vp ? 900 : 720)) * 2 + (f.x >= 80 ? 1 : 0);
		int ar = (cy >> 3) * 80 + f.x % 80;
		ct = ivec2(ar % 160, 90 + ar / 160);
		bi = 14400 + ar;
		y = cy & 7;
	}
	uvec4 c = texelFetch(u_code, ct, 0);
	int yy = y < 4 ? y : 7 - y;
	int sg = y < 4 ? 1 : -1;
	int h0 = int(yy == 0), h1 = int(yy == 1), h2 = int(yy == 2), h3 = int(yy == 3);
	int cy0 = 1448 * h0 + 1448 * h1 + 1448 * h2 + 1448 * h3;
	int cy1 = sg * (2009 * h0 + 1703 * h1 + 1138 * h2 + 400 * h3);
	int cy2 = 1892 * h0 + 784 * h1 + -784 * h2 + -1892 * h3;
	int cy3 = sg * (1703 * h0 + -400 * h1 + -2009 * h2 + -1138 * h3);
	int cy4 = 1448 * h0 + -1448 * h1 + -1448 * h2 + 1448 * h3;
	int cy5 = sg * (1138 * h0 + -2009 * h1 + 400 * h2 + 1703 * h3);
	int cy6 = 784 * h0 + -1892 * h1 + 1892 * h2 + -784 * h3;
	int cy7 = sg * (400 * h0 + -1138 * h1 + 1703 * h2 + -2009 * h3);
	if (f.y < 720) {
		uint w0 = c.x;
		uint w1 = c.y;
		uint w2 = c.z;
		uint w3 = c.w;
		int t0 = 0, t1 = 0, t2 = 0, t3 = 0, t4 = 0, t5 = 0, t6 = 0, t7 = 0;
		bool inter = (w0 & 1u) != 0u;
		if (!inter) {
			int pe = pe16(int(((w0 >> 1u) & 15u)));
			uint me = uint(me16(int(((w0 >> 1u) & 15u))));
			uint sh18 = uint(18 - pe);
			uint rn18 = 1u << (sh18 - 1u);
			uint sh19 = uint(19 - pe);
			uint rn19 = 1u << (sh19 - 1u);
			t1 += (((int(((w0 >> 14u) & 63u)) * 2 + (-64)) * int((18577u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t0 += (((int(((w0 >> 20u) & 63u)) * 2 + (-64)) * int((18584u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t0 += (((int(((w0 >> 26u) & 31u)) * 2 + (-32)) * int((17787u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t1 += (((int((((w0 >> 31u) | (w1 << 1u)) & 31u)) * 2 + (-32)) * int((30819u * me + rn19) >> sh19) + 64) >> 7) * cy1;
			t2 += (((int(((w1 >> 4u) & 31u)) * 2 + (-32)) * int((16625u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t3 += (((int(((w1 >> 9u) & 15u)) * 2 + (-16)) * int((17056u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t2 += (((int(((w1 >> 13u) & 15u)) * 2 + (-16)) * int((16401u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t1 += (((int(((w1 >> 17u) & 15u)) * 2 + (-16)) * int((17941u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t0 += (((int(((w1 >> 21u) & 15u)) * 2 + (-16)) * int((19650u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t0 += (((int(((w1 >> 25u) & 15u)) * 2 + (-16)) * int((28250u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t1 += (((int((((w1 >> 29u) | (w2 << 3u)) & 15u)) * 2 + (-16)) * int((26040u * me + rn19) >> sh19) + 64) >> 7) * cy3;
			t2 += (((int(((w2 >> 1u) & 7u)) * 2 + (-8)) * int((20211u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t3 += (((int(((w2 >> 4u) & 7u)) * 2 + (-8)) * int((17578u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t4 += (((int(((w2 >> 7u) & 7u)) * 2 + (-8)) * int((19326u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t5 += (((int(((w2 >> 10u) & 7u)) * 2 + (-8)) * int((26919u * me + rn19) >> sh19) + 64) >> 7) * cy0;
			t4 += (((int(((w2 >> 13u) & 7u)) * 2 + (-8)) * int((25019u * me + rn19) >> sh19) + 64) >> 7) * cy1;
			t3 += (((int(((w2 >> 16u) & 7u)) * 2 + (-8)) * int((28740u * me + rn19) >> sh19) + 64) >> 7) * cy2;
			t2 += (((int(((w2 >> 19u) & 7u)) * 2 + (-8)) * int((31003u * me + rn19) >> sh19) + 64) >> 7) * cy3;
			t1 += (((int(((w2 >> 22u) & 7u)) * 2 + (-8)) * int((30710u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t0 += (((int(((w2 >> 25u) & 7u)) * 2 + (-8)) * int((31277u * me + rn19) >> sh19) + 64) >> 7) * cy5;
			t0 += (((int(((w2 >> 28u) & 3u)) * 2 + (-3)) * int((16497u * me + rn18) >> sh18) + 64) >> 7) * cy6;
			t1 += (((int(((w2 >> 30u) & 3u)) * 2 + (-3)) * int((16728u * me + rn18) >> sh18) + 64) >> 7) * cy5;
			t2 += (((int(((w3 >> 0u) & 7u)) * 2 + (-8)) * int((23518u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t3 += (((int(((w3 >> 3u) & 3u)) * 2 + (-3)) * int((17053u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t4 += (((int(((w3 >> 5u) & 3u)) * 2 + (-3)) * int((31112u * me + rn19) >> sh19) + 64) >> 7) * cy2;
			t5 += (((int(((w3 >> 7u) & 3u)) * 2 + (-3)) * int((26341u * me + rn19) >> sh19) + 64) >> 7) * cy1;
			t6 += (((int(((w3 >> 9u) & 3u)) * 2 + (-3)) * int((29584u * me + rn19) >> sh19) + 64) >> 7) * cy0;
			t7 += (((int(((w3 >> 11u) & 3u)) * 2 + (-3)) * int((23024u * me + rn19) >> sh19) + 64) >> 7) * cy0;
			t6 += (((int(((w3 >> 13u) & 1u)) * 2 + (-1)) * int((24597u * me + rn19) >> sh19) + 64) >> 7) * cy1;
			t5 += (((int(((w3 >> 14u) & 3u)) * 2 + (-3)) * int((22386u * me + rn19) >> sh19) + 64) >> 7) * cy2;
			t4 += (((int(((w3 >> 16u) & 3u)) * 2 + (-3)) * int((26048u * me + rn19) >> sh19) + 64) >> 7) * cy3;
			t3 += (((int(((w3 >> 18u) & 3u)) * 2 + (-3)) * int((27337u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t2 += (((int(((w3 >> 20u) & 3u)) * 2 + (-3)) * int((26284u * me + rn19) >> sh19) + 64) >> 7) * cy5;
			t1 += (((int(((w3 >> 22u) & 3u)) * 2 + (-3)) * int((24398u * me + rn19) >> sh19) + 64) >> 7) * cy6;
			t0 += (((int(((w3 >> 24u) & 3u)) * 2 + (-3)) * int((22707u * me + rn19) >> sh19) + 64) >> 7) * cy7;
			t2 += (((int(((w3 >> 26u) & 1u)) * 2 + (-1)) * int((25443u * me + rn19) >> sh19) + 64) >> 7) * cy6;
			t3 += (((int(((w3 >> 27u) & 1u)) * 2 + (-1)) * int((27825u * me + rn19) >> sh19) + 64) >> 7) * cy5;
			t4 += (((int(((w3 >> 28u) & 3u)) * 2 + (-3)) * int((21756u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t5 += (((int(((w3 >> 30u) & 1u)) * 2 + (-1)) * int((25245u * me + rn19) >> sh19) + 64) >> 7) * cy3;
			t4 += (((int(((w3 >> 31u) & 1u)) * 2 + (-1)) * int((23042u * me + rn19) >> sh19) + 64) >> 7) * cy5;
			t0 += (128 * int(((w0 >> 5u) & 511u)) + 64) * cy0;
		} else {
			int ef = int(((w0 >> 1u) & 15u));
			if (ef != 0) {
				int pe = pe15(ef - 1);
				uint me = uint(me15(ef - 1));
				uint sh17 = uint(17 - pe);
				uint rn17 = 1u << (sh17 - 1u);
				uint sh18 = uint(18 - pe);
				uint rn18 = 1u << (sh18 - 1u);
				uint sh19 = uint(19 - pe);
				uint rn19 = 1u << (sh19 - 1u);
				t0 += (((int(((w0 >> 5u) & 31u)) * 2 + (-32)) * int((18534u * me + rn17) >> sh17) + 64) >> 7) * cy0;
				t1 += (((int(((w0 >> 10u) & 15u)) * 2 + (-16)) * int((29709u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t0 += (((int(((w0 >> 14u) & 15u)) * 2 + (-16)) * int((26181u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t0 += (((int(((w0 >> 18u) & 7u)) * 2 + (-8)) * int((28086u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t1 += (((int(((w0 >> 21u) & 7u)) * 2 + (-8)) * int((25727u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t2 += (((int(((w0 >> 24u) & 7u)) * 2 + (-8)) * int((28757u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t3 += (((int(((w0 >> 27u) & 7u)) * 2 + (-8)) * int((21414u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t2 += (((int((((w0 >> 30u) | (w1 << 2u)) & 7u)) * 2 + (-8)) * int((19696u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t1 += (((int(((w1 >> 1u) & 7u)) * 2 + (-8)) * int((20703u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t0 += (((int(((w1 >> 4u) & 7u)) * 2 + (-8)) * int((22284u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t0 += (((int(((w1 >> 7u) & 3u)) * 2 + (-3)) * int((25067u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t1 += (((int(((w1 >> 9u) & 3u)) * 2 + (-3)) * int((23583u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t2 += (((int(((w1 >> 11u) & 7u)) * 2 + (-8)) * int((18223u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t3 += (((int(((w1 >> 14u) & 3u)) * 2 + (-3)) * int((24807u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t4 += (((int(((w1 >> 16u) & 7u)) * 2 + (-8)) * int((18351u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t5 += (((int(((w1 >> 19u) & 3u)) * 2 + (-3)) * int((20582u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t4 += (((int(((w1 >> 21u) & 3u)) * 2 + (-3)) * int((19198u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t3 += (((int(((w1 >> 23u) & 3u)) * 2 + (-3)) * int((20741u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t2 += (((int(((w1 >> 25u) & 3u)) * 2 + (-3)) * int((21459u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t1 += (((int(((w1 >> 27u) & 3u)) * 2 + (-3)) * int((21244u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t0 += (((int(((w1 >> 29u) & 3u)) * 2 + (-3)) * int((21714u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t0 += (((int((((w1 >> 31u) | (w2 << 1u)) & 3u)) * 2 + (-3)) * int((22372u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t1 += (((int(((w2 >> 1u) & 3u)) * 2 + (-3)) * int((22173u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t2 += (((int(((w2 >> 3u) & 3u)) * 2 + (-3)) * int((16740u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t3 += (((int(((w2 >> 5u) & 3u)) * 2 + (-3)) * int((22312u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t4 += (((int(((w2 >> 7u) & 3u)) * 2 + (-3)) * int((21134u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t5 += (((int(((w2 >> 9u) & 3u)) * 2 + (-3)) * int((19002u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t6 += (((int(((w2 >> 11u) & 3u)) * 2 + (-3)) * int((21242u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t7 += (((int(((w2 >> 13u) & 3u)) * 2 + (-3)) * int((17158u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t6 += (((int(((w2 >> 15u) & 3u)) * 2 + (-3)) * int((18877u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t5 += (((int(((w2 >> 17u) & 3u)) * 2 + (-3)) * int((32350u * me + rn19) >> sh19) + 64) >> 7) * cy2;
				t4 += (((int(((w2 >> 19u) & 3u)) * 2 + (-3)) * int((17860u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t3 += (((int(((w2 >> 21u) & 3u)) * 2 + (-3)) * int((18069u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t2 += (((int(((w2 >> 23u) & 3u)) * 2 + (-3)) * int((17241u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t1 += (((int(((w2 >> 25u) & 3u)) * 2 + (-3)) * int((16718u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t0 += (((int(((w2 >> 27u) & 3u)) * 2 + (-3)) * int((31598u * me + rn19) >> sh19) + 64) >> 7) * cy7;
				t1 += (((int(((w2 >> 29u) & 3u)) * 2 + (-3)) * int((16586u * me + rn18) >> sh18) + 64) >> 7) * cy7;
				t2 += (((int((((w2 >> 31u) | (w3 << 1u)) & 3u)) * 2 + (-3)) * int((18403u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t3 += (((int(((w3 >> 1u) & 3u)) * 2 + (-3)) * int((19948u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t4 += (((int(((w3 >> 3u) & 1u)) * 2 + (-1)) * int((19665u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t5 += (((int(((w3 >> 4u) & 3u)) * 2 + (-3)) * int((18911u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t6 += (((int(((w3 >> 6u) & 3u)) * 2 + (-3)) * int((19866u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t7 += (((int(((w3 >> 8u) & 3u)) * 2 + (-3)) * int((16472u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t7 += (((int(((w3 >> 10u) & 1u)) * 2 + (-1)) * int((18716u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t6 += (((int(((w3 >> 11u) & 3u)) * 2 + (-3)) * int((17535u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t5 += (((int(((w3 >> 13u) & 3u)) * 2 + (-3)) * int((20383u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t4 += (((int(((w3 >> 15u) & 3u)) * 2 + (-3)) * int((16801u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t3 += (((int(((w3 >> 17u) & 3u)) * 2 + (-3)) * int((19203u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t2 += (((int(((w3 >> 19u) & 3u)) * 2 + (-3)) * int((17032u * me + rn18) >> sh18) + 64) >> 7) * cy7;
				t3 += (((int(((w3 >> 21u) & 1u)) * 2 + (-1)) * int((18821u * me + rn18) >> sh18) + 64) >> 7) * cy7;
				t4 += (((int(((w3 >> 22u) & 3u)) * 2 + (-3)) * int((16592u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t5 += (((int(((w3 >> 24u) & 3u)) * 2 + (-3)) * int((17175u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t6 += (((int(((w3 >> 26u) & 3u)) * 2 + (-3)) * int((31380u * me + rn19) >> sh19) + 64) >> 7) * cy4;
				t7 += (((int(((w3 >> 28u) & 1u)) * 2 + (-1)) * int((17090u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t6 += (((int(((w3 >> 29u) & 1u)) * 2 + (-1)) * int((18091u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t5 += (((int(((w3 >> 30u) & 1u)) * 2 + (-1)) * int((18420u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t4 += (((int(((w3 >> 31u) & 1u)) * 2 + (-1)) * int((16989u * me + rn18) >> sh18) + 64) >> 7) * cy7;
			}
		}
		int q0 = clamp((t0 + 2048) >> 12, -65536, 65535);
		int q1 = clamp((t1 + 2048) >> 12, -65536, 65535);
		int q2 = clamp((t2 + 2048) >> 12, -65536, 65535);
		int q3 = clamp((t3 + 2048) >> 12, -65536, 65535);
		int q4 = clamp((t4 + 2048) >> 12, -65536, 65535);
		int q5 = clamp((t5 + 2048) >> 12, -65536, 65535);
		int q6 = clamp((t6 + 2048) >> 12, -65536, 65535);
		int q7 = clamp((t7 + 2048) >> 12, -65536, 65535);
		int ev0 = q0 * 2896 + q2 * 3784 + q4 * 2896 + q6 * 1567;
		int od0 = q1 * 4017 + q3 * 3406 + q5 * 2276 + q7 * 799;
		int ev1 = q0 * 2896 + q2 * 1567 + q4 * -2896 + q6 * -3784;
		int od1 = q1 * 3406 + q3 * -799 + q5 * -4017 + q7 * -2276;
		int ev2 = q0 * 2896 + q2 * -1567 + q4 * -2896 + q6 * 3784;
		int od2 = q1 * 2276 + q3 * -4017 + q5 * 799 + q7 * 3406;
		int ev3 = q0 * 2896 + q2 * -3784 + q4 * 2896 + q6 * -1567;
		int od3 = q1 * 799 + q3 * -2276 + q5 * 3406 + q7 * -4017;
		ivec4 vl = (ivec4(ev0 + od0, ev1 + od1, ev2 + od2, ev3 + od3) + 131072) >> 18;
		ivec4 vh = (ivec4(ev3 - od3, ev2 - od2, ev1 - od1, ev0 - od0) + 131072) >> 18;
		pix = clamp(vl + (inter ? rl : ivec4(0)), 0, 255);
		pix2 = clamp(vh + (inter ? rh : ivec4(0)), 0, 255);
	} else {
		uint w0 = vp ? c.z : c.x;
		uint w1 = vp ? c.w : c.y;
		int t0 = 0, t1 = 0, t2 = 0, t3 = 0, t4 = 0, t5 = 0, t6 = 0, t7 = 0;
		bool inter = (w0 & 1u) != 0u;
		if (!inter) {
			int pe = pe16(int(((w0 >> 1u) & 15u)));
			uint me = uint(me16(int(((w0 >> 1u) & 15u))));
			uint sh17 = uint(17 - pe);
			uint rn17 = 1u << (sh17 - 1u);
			uint sh18 = uint(18 - pe);
			uint rn18 = 1u << (sh18 - 1u);
			t1 += (((int(((w0 >> 13u) & 15u)) * 2 + (-16)) * int((19319u * me + rn17) >> sh17) + 64) >> 7) * cy0;
			t0 += (((int(((w0 >> 17u) & 15u)) * 2 + (-16)) * int((19796u * me + rn17) >> sh17) + 64) >> 7) * cy1;
			t0 += (((int(((w0 >> 21u) & 7u)) * 2 + (-8)) * int((17441u * me + rn17) >> sh17) + 64) >> 7) * cy2;
			t1 += (((int(((w0 >> 24u) & 7u)) * 2 + (-8)) * int((31894u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t2 += (((int(((w0 >> 27u) & 7u)) * 2 + (-8)) * int((17535u * me + rn17) >> sh17) + 64) >> 7) * cy0;
			t3 += (((int((((w0 >> 30u) | (w1 << 2u)) & 7u)) * 2 + (-8)) * int((22884u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t2 += (((int(((w1 >> 1u) & 7u)) * 2 + (-8)) * int((21033u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t1 += (((int(((w1 >> 4u) & 7u)) * 2 + (-8)) * int((21311u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t0 += (((int(((w1 >> 7u) & 7u)) * 2 + (-8)) * int((23049u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t0 += (((int(((w1 >> 10u) & 3u)) * 2 + (-3)) * int((26677u * me + rn18) >> sh18) + 64) >> 7) * cy4;
			t1 += (((int(((w1 >> 12u) & 3u)) * 2 + (-3)) * int((22921u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t2 += (((int(((w1 >> 14u) & 3u)) * 2 + (-3)) * int((23295u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t3 += (((int(((w1 >> 16u) & 3u)) * 2 + (-3)) * int((22498u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t4 += (((int(((w1 >> 18u) & 3u)) * 2 + (-3)) * int((27038u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t5 += (((int(((w1 >> 20u) & 3u)) * 2 + (-3)) * int((20057u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t4 += (((int(((w1 >> 22u) & 1u)) * 2 + (-1)) * int((23858u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t3 += (((int(((w1 >> 23u) & 1u)) * 2 + (-1)) * int((23607u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t2 += (((int(((w1 >> 24u) & 1u)) * 2 + (-1)) * int((23647u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t1 += (((int(((w1 >> 25u) & 1u)) * 2 + (-1)) * int((24624u * me + rn18) >> sh18) + 64) >> 7) * cy4;
			t0 += (((int(((w1 >> 26u) & 3u)) * 2 + (-3)) * int((20010u * me + rn18) >> sh18) + 64) >> 7) * cy5;
			t0 += (((int(((w1 >> 28u) & 1u)) * 2 + (-1)) * int((20935u * me + rn18) >> sh18) + 64) >> 7) * cy6;
			t2 += (((int(((w1 >> 29u) & 1u)) * 2 + (-1)) * int((19956u * me + rn18) >> sh18) + 64) >> 7) * cy4;
			t3 += (((int(((w1 >> 30u) & 1u)) * 2 + (-1)) * int((19880u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t6 += (((int(((w1 >> 31u) & 1u)) * 2 + (-1)) * int((21244u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t0 += (256 * int(((w0 >> 5u) & 255u)) + -32640) * cy0;
		} else {
			int ef = int(((w0 >> 1u) & 15u));
			if (ef != 0) {
				int pe = pe15(ef - 1);
				uint me = uint(me15(ef - 1));
				uint sh17 = uint(17 - pe);
				uint rn17 = 1u << (sh17 - 1u);
				uint sh18 = uint(18 - pe);
				uint rn18 = 1u << (sh18 - 1u);
				t0 += (((int(((w0 >> 5u) & 31u)) * 2 + (-32)) * int((32733u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t1 += (((int(((w0 >> 10u) & 15u)) * 2 + (-16)) * int((25047u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t0 += (((int(((w0 >> 14u) & 7u)) * 2 + (-8)) * int((16844u * me + rn17) >> sh17) + 64) >> 7) * cy1;
				t0 += (((int(((w0 >> 17u) & 7u)) * 2 + (-8)) * int((21785u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t1 += (((int(((w0 >> 20u) & 7u)) * 2 + (-8)) * int((21800u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t2 += (((int(((w0 >> 23u) & 7u)) * 2 + (-8)) * int((25602u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t3 += (((int(((w0 >> 26u) & 3u)) * 2 + (-3)) * int((26348u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t2 += (((int(((w0 >> 28u) & 3u)) * 2 + (-3)) * int((22497u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t1 += (((int(((w0 >> 30u) & 3u)) * 2 + (-3)) * int((21765u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t0 += (((int(((w1 >> 0u) & 3u)) * 2 + (-3)) * int((21518u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t0 += (((int(((w1 >> 2u) & 3u)) * 2 + (-3)) * int((19839u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t1 += (((int(((w1 >> 4u) & 1u)) * 2 + (-1)) * int((22886u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t2 += (((int(((w1 >> 5u) & 1u)) * 2 + (-1)) * int((24093u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t3 += (((int(((w1 >> 6u) & 1u)) * 2 + (-1)) * int((24573u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t4 += (((int(((w1 >> 7u) & 3u)) * 2 + (-3)) * int((24596u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t5 += (((int(((w1 >> 9u) & 1u)) * 2 + (-1)) * int((25115u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t4 += (((int(((w1 >> 10u) & 3u)) * 2 + (-3)) * int((19792u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t3 += (((int(((w1 >> 12u) & 1u)) * 2 + (-1)) * int((24407u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t2 += (((int(((w1 >> 13u) & 1u)) * 2 + (-1)) * int((23497u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t1 += (((int(((w1 >> 14u) & 1u)) * 2 + (-1)) * int((24235u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t0 += (((int(((w1 >> 15u) & 1u)) * 2 + (-1)) * int((20127u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t0 += (((int(((w1 >> 16u) & 1u)) * 2 + (-1)) * int((21268u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t1 += (((int(((w1 >> 17u) & 1u)) * 2 + (-1)) * int((24116u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t2 += (((int(((w1 >> 18u) & 1u)) * 2 + (-1)) * int((20168u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t3 += (((int(((w1 >> 19u) & 1u)) * 2 + (-1)) * int((20394u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t4 += (((int(((w1 >> 20u) & 1u)) * 2 + (-1)) * int((21310u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t5 += (((int(((w1 >> 21u) & 3u)) * 2 + (-3)) * int((19404u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t6 += (((int(((w1 >> 23u) & 1u)) * 2 + (-1)) * int((25032u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t7 += (((int(((w1 >> 24u) & 1u)) * 2 + (-1)) * int((23842u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t6 += (((int(((w1 >> 25u) & 1u)) * 2 + (-1)) * int((21179u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t5 += (((int(((w1 >> 26u) & 1u)) * 2 + (-1)) * int((21725u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t4 += (((int(((w1 >> 27u) & 1u)) * 2 + (-1)) * int((21982u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t3 += (((int(((w1 >> 28u) & 1u)) * 2 + (-1)) * int((21587u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t2 += (((int(((w1 >> 29u) & 1u)) * 2 + (-1)) * int((20857u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t1 += (((int(((w1 >> 30u) & 1u)) * 2 + (-1)) * int((20252u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t0 += (((int(((w1 >> 31u) & 1u)) * 2 + (-1)) * int((21136u * me + rn18) >> sh18) + 64) >> 7) * cy7;
			}
		}
		int q0 = clamp((t0 + 2048) >> 12, -65536, 65535);
		int q1 = clamp((t1 + 2048) >> 12, -65536, 65535);
		int q2 = clamp((t2 + 2048) >> 12, -65536, 65535);
		int q3 = clamp((t3 + 2048) >> 12, -65536, 65535);
		int q4 = clamp((t4 + 2048) >> 12, -65536, 65535);
		int q5 = clamp((t5 + 2048) >> 12, -65536, 65535);
		int q6 = clamp((t6 + 2048) >> 12, -65536, 65535);
		int q7 = clamp((t7 + 2048) >> 12, -65536, 65535);
		int ev0 = q0 * 2896 + q2 * 3784 + q4 * 2896 + q6 * 1567;
		int od0 = q1 * 4017 + q3 * 3406 + q5 * 2276 + q7 * 799;
		int ev1 = q0 * 2896 + q2 * 1567 + q4 * -2896 + q6 * -3784;
		int od1 = q1 * 3406 + q3 * -799 + q5 * -4017 + q7 * -2276;
		int ev2 = q0 * 2896 + q2 * -1567 + q4 * -2896 + q6 * 3784;
		int od2 = q1 * 2276 + q3 * -4017 + q5 * 799 + q7 * 3406;
		int ev3 = q0 * 2896 + q2 * -3784 + q4 * 2896 + q6 * -1567;
		int od3 = q1 * 799 + q3 * -2276 + q5 * 3406 + q7 * -4017;
		ivec4 vl = (ivec4(ev0 + od0, ev1 + od1, ev2 + od2, ev3 + od3) + 131072) >> 18;
		ivec4 vh = (ivec4(ev3 - od3, ev2 - od2, ev1 - od1, ev0 - od0) + 131072) >> 18;
		pix = clamp(vl + (inter ? rl : ivec4(128)), 0, 255);
		pix2 = clamp(vh + (inter ? rh : ivec4(128)), 0, 255);
	}
	uvec4 a = uvec4(pix);
	uvec4 b = uvec4(pix2);
	o = uvec4(a.x | (a.y << 8u) | (a.z << 16u) | (a.w << 24u), b.x | (b.y << 8u) | (b.z << 16u) | (b.w << 24u), 0u, 0u);
}
`,
	},
	low: {
		packY: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_raw;
uniform usampler2D u_ref;
uniform usampler2D u_dup;
uniform int u_start;
uniform int u_inter;
uniform uint u_seq;
uniform int u_trials;
uniform int u_plane;
uniform int u_planes;
out uvec4 o;
float sc16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 0.125 : 0.198425131) : (e < 3 ? 0.314980262 : 0.5)) : (e < 6 ? (e < 5 ? 0.793700526 : 1.25992105) : (e < 7 ? 2.0 : 3.1748021))) : (e < 12 ? (e < 10 ? (e < 9 ? 5.0396842 : 8.0) : (e < 11 ? 12.6992084 : 20.1587368)) : (e < 14 ? (e < 13 ? 32.0 : 50.7968337) : (e < 15 ? 80.6349472 : 128.0))));
}
float isc16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 8.0 : 5.0396842) : (e < 3 ? 3.1748021 : 2.0)) : (e < 6 ? (e < 5 ? 1.25992105 : 0.793700526) : (e < 7 ? 0.5 : 0.314980262))) : (e < 12 ? (e < 10 ? (e < 9 ? 0.198425131 : 0.125) : (e < 11 ? 0.0787450656 : 0.0496062829)) : (e < 14 ? (e < 13 ? 0.03125 : 0.0196862664) : (e < 15 ? 0.0124015707 : 0.0078125))));
}
float sc15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 0.125 : (e < 2 ? 0.205083839 : 0.336475048)) : (e < 5 ? (e < 4 ? 0.552044757 : 0.905723664) : (e < 6 ? 1.48599429 : 2.43802731))) : (e < 11 ? (e < 9 ? (e < 8 ? 4.0 : 6.56268285) : (e < 10 ? 10.7672015 : 17.6654322)) : (e < 13 ? (e < 12 ? 28.9831573 : 47.5518173) : (e < 14 ? 78.0168739 : 128.0))));
}
float isc15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 8.0 : (e < 2 ? 4.87605462 : 2.97198858)) : (e < 5 ? (e < 4 ? 1.81144733 : 1.10408951) : (e < 6 ? 0.672950096 : 0.410167678))) : (e < 11 ? (e < 9 ? (e < 8 ? 0.25 : 0.152376707) : (e < 10 ? 0.0928746431 : 0.056607729)) : (e < 13 ? (e < 12 ? 0.0345027973 : 0.0210296905) : (e < 14 ? 0.0128177399 : 0.0078125))));
}
void main() {
	ivec2 b = ivec2(gl_FragCoord.xy);
	uvec2 ct0w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 0), 0).xy;
	vec4 ct00 = vec4((uvec4(ct0w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct01 = vec4((uvec4(ct0w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct1w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 1), 0).xy;
	vec4 ct10 = vec4((uvec4(ct1w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct11 = vec4((uvec4(ct1w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct2w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 2), 0).xy;
	vec4 ct20 = vec4((uvec4(ct2w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct21 = vec4((uvec4(ct2w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct3w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 3), 0).xy;
	vec4 ct30 = vec4((uvec4(ct3w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct31 = vec4((uvec4(ct3w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct4w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 4), 0).xy;
	vec4 ct40 = vec4((uvec4(ct4w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct41 = vec4((uvec4(ct4w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct5w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 5), 0).xy;
	vec4 ct50 = vec4((uvec4(ct5w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct51 = vec4((uvec4(ct5w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct6w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 6), 0).xy;
	vec4 ct60 = vec4((uvec4(ct6w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct61 = vec4((uvec4(ct6w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct7w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 7), 0).xy;
	vec4 ct70 = vec4((uvec4(ct7w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct71 = vec4((uvec4(ct7w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 xi00 = ct00 - 0.0;
	vec4 xi01 = ct01 - 0.0;
	vec4 xi10 = ct10 - 0.0;
	vec4 xi11 = ct11 - 0.0;
	vec4 xi20 = ct20 - 0.0;
	vec4 xi21 = ct21 - 0.0;
	vec4 xi30 = ct30 - 0.0;
	vec4 xi31 = ct31 - 0.0;
	vec4 xi40 = ct40 - 0.0;
	vec4 xi41 = ct41 - 0.0;
	vec4 xi50 = ct50 - 0.0;
	vec4 xi51 = ct51 - 0.0;
	vec4 xi60 = ct60 - 0.0;
	vec4 xi61 = ct61 - 0.0;
	vec4 xi70 = ct70 - 0.0;
	vec4 xi71 = ct71 - 0.0;
	uint wi0 = 0u;
	uint wi1 = 0u;
	uint wi2 = 0u;
	uint wi3 = 0u;
	float ierr;
	uint wih;
	{
		vec4 Xe0 = xi00 + xi01.wzyx;
		vec4 Xd0 = xi00 - xi01.wzyx;
		vec4 Xt0a = vec4(dot(Xe0, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd0, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe0, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd0, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt0b = vec4(dot(Xe0, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd0, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe0, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd0, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe1 = xi10 + xi11.wzyx;
		vec4 Xd1 = xi10 - xi11.wzyx;
		vec4 Xt1a = vec4(dot(Xe1, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd1, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe1, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd1, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt1b = vec4(dot(Xe1, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd1, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe1, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd1, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe2 = xi20 + xi21.wzyx;
		vec4 Xd2 = xi20 - xi21.wzyx;
		vec4 Xt2a = vec4(dot(Xe2, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd2, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe2, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd2, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt2b = vec4(dot(Xe2, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd2, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe2, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd2, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe3 = xi30 + xi31.wzyx;
		vec4 Xd3 = xi30 - xi31.wzyx;
		vec4 Xt3a = vec4(dot(Xe3, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd3, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe3, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd3, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt3b = vec4(dot(Xe3, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd3, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe3, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd3, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe4 = xi40 + xi41.wzyx;
		vec4 Xd4 = xi40 - xi41.wzyx;
		vec4 Xt4a = vec4(dot(Xe4, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd4, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe4, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd4, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt4b = vec4(dot(Xe4, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd4, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe4, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd4, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe5 = xi50 + xi51.wzyx;
		vec4 Xd5 = xi50 - xi51.wzyx;
		vec4 Xt5a = vec4(dot(Xe5, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd5, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe5, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd5, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt5b = vec4(dot(Xe5, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd5, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe5, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd5, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe6 = xi60 + xi61.wzyx;
		vec4 Xd6 = xi60 - xi61.wzyx;
		vec4 Xt6a = vec4(dot(Xe6, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd6, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe6, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd6, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt6b = vec4(dot(Xe6, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd6, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe6, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd6, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe7 = xi70 + xi71.wzyx;
		vec4 Xd7 = xi70 - xi71.wzyx;
		vec4 Xt7a = vec4(dot(Xe7, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd7, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe7, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd7, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt7b = vec4(dot(Xe7, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd7, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe7, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd7, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 XE0a = Xt0a + Xt7a;
		vec4 XO0a = Xt0a - Xt7a;
		vec4 XE1a = Xt1a + Xt6a;
		vec4 XO1a = Xt1a - Xt6a;
		vec4 XE2a = Xt2a + Xt5a;
		vec4 XO2a = Xt2a - Xt5a;
		vec4 XE3a = Xt3a + Xt4a;
		vec4 XO3a = Xt3a - Xt4a;
		vec4 XE0b = Xt0b + Xt7b;
		vec4 XO0b = Xt0b - Xt7b;
		vec4 XE1b = Xt1b + Xt6b;
		vec4 XO1b = Xt1b - Xt6b;
		vec4 XE2b = Xt2b + Xt5b;
		vec4 XO2b = Xt2b - Xt5b;
		vec4 XE3b = Xt3b + Xt4b;
		vec4 XO3b = Xt3b - Xt4b;
		vec4 XA0 = 0.353553391 * XE0a + 0.353553391 * XE1a + 0.353553391 * XE2a + 0.353553391 * XE3a;
		vec4 XB0 = 0.353553391 * XE0b + 0.353553391 * XE1b + 0.353553391 * XE2b + 0.353553391 * XE3b;
		vec4 XA1 = 0.49039264 * XO0a + 0.415734806 * XO1a + 0.277785117 * XO2a + 0.097545161 * XO3a;
		vec4 XB1 = 0.49039264 * XO0b + 0.415734806 * XO1b + 0.277785117 * XO2b + 0.097545161 * XO3b;
		vec4 XA2 = 0.461939766 * XE0a + 0.191341716 * XE1a + -0.191341716 * XE2a + -0.461939766 * XE3a;
		vec4 XB2 = 0.461939766 * XE0b + 0.191341716 * XE1b + -0.191341716 * XE2b + -0.461939766 * XE3b;
		vec4 XA3 = 0.415734806 * XO0a + -0.097545161 * XO1a + -0.49039264 * XO2a + -0.277785117 * XO3a;
		vec4 XB3 = 0.415734806 * XO0b + -0.097545161 * XO1b + -0.49039264 * XO2b + -0.277785117 * XO3b;
		vec4 XA4 = 0.353553391 * XE0a + -0.353553391 * XE1a + -0.353553391 * XE2a + 0.353553391 * XE3a;
		vec4 XB4 = 0.353553391 * XE0b + -0.353553391 * XE1b + -0.353553391 * XE2b + 0.353553391 * XE3b;
		vec4 XA5 = 0.277785117 * XO0a + -0.49039264 * XO1a + 0.097545161 * XO2a + 0.415734806 * XO3a;
		vec4 XB5 = 0.277785117 * XO0b + -0.49039264 * XO1b + 0.097545161 * XO2b + 0.415734806 * XO3b;
		vec4 XA6 = 0.191341716 * XE0a + -0.461939766 * XE1a + 0.461939766 * XE2a + -0.191341716 * XE3a;
		vec4 XB6 = 0.191341716 * XE0b + -0.461939766 * XE1b + 0.461939766 * XE2b + -0.191341716 * XE3b;
		vec4 XA7 = 0.097545161 * XO0a + -0.277785117 * XO1a + 0.415734806 * XO2a + -0.49039264 * XO3a;
		vec4 XB7 = 0.097545161 * XO0b + -0.277785117 * XO1b + 0.415734806 * XO2b + -0.49039264 * XO3b;
		float XDC = dot(xi00 + xi01 + xi10 + xi11 + xi20 + xi21 + xi30 + xi31 + xi40 + xi41 + xi50 + xi51 + xi60 + xi61 + xi70 + xi71, vec4(0.125));
		float dq = clamp(floor((XDC - 0.0) * 0.25), 0.0, 511.0);
		float dr = (dq + 0.5) * 4.0 + 0.0 - XDC;
		float nk_i = dot(vec4(XB1.w, XB2.z, XB2.w, XB3.z), vec4(XB1.w, XB2.z, XB2.w, XB3.z)) + dot(vec4(XB3.w, XB4.y, XB4.z, XB4.w), vec4(XB3.w, XB4.y, XB4.z, XB4.w)) + dot(vec4(XB5.y, XB5.z, XB5.w, XA6.w), vec4(XB5.y, XB5.z, XB5.w, XA6.w)) + dot(vec4(XB6.x, XB6.y, XB6.z, XB6.w), vec4(XB6.x, XB6.y, XB6.z, XB6.w)) + dot(vec4(XA7.y, XA7.z, XA7.w, XB7.x), vec4(XA7.y, XA7.z, XA7.w, XB7.x)) + dot(vec4(XB7.y, XB7.z, XB7.w, 0.0), vec4(XB7.y, XB7.z, XB7.w, 0.0));
		vec4 gi0 = vec4(XA0.y, XA1.x, XA2.x, XA1.y);
		vec4 gi1 = vec4(XA0.z, XA0.w, XA1.z, XA2.y);
		vec4 gi2 = vec4(XA3.x, XA4.x, XA3.y, XA2.z);
		vec4 gi3 = vec4(XA1.w, XB0.x, XB0.y, XB1.x);
		vec4 gi4 = vec4(XA2.w, XA3.z, XA4.y, XA5.x);
		vec4 gi5 = vec4(XA4.z, 0.0, 0.0, 0.0);
		vec4 gi6 = vec4(XA6.x, XA5.y, XA3.w, XB2.x);
		vec4 gi7 = vec4(XB1.y, XB0.z, XB0.w, XB1.z);
		vec4 gi8 = vec4(XB2.y, XB3.x, XA4.w, XA5.z);
		vec4 gi9 = vec4(XA6.y, XA7.x, XA6.z, XA5.w);
		vec4 gi10 = vec4(XB4.x, XB3.y, XB5.x, 0.0);
		float en_i = dot(gi0 * vec4(1.76394134, 1.76319768, 1.84226716, 2.12649027), gi0 * vec4(1.76394134, 1.76319768, 1.84226716, 2.12649027)) + dot(gi1 * vec4(1.97097978, 1.92116396, 1.9979069, 1.82644646), gi1 * vec4(1.97097978, 1.92116396, 1.9979069, 1.82644646)) + dot(gi2 * vec4(1.66760053, 2.31989438, 2.51671987, 1.62130112), gi2 * vec4(1.66760053, 2.31989438, 2.51671987, 1.62130112)) + dot(gi3 * vec4(1.86419788, 1.6955513, 2.43456661, 2.61944074), gi3 * vec4(1.86419788, 1.6955513, 2.43456661, 2.61944074)) + dot(gi4 * vec4(2.28034045, 2.11382817, 2.1340319, 2.09534337), gi4 * vec4(2.28034045, 2.11382817, 2.1340319, 2.09534337)) + dot(gi5 * vec4(2.78657341, 0.0, 0.0, 0.0), gi5 * vec4(2.78657341, 0.0, 0.0, 0.0)) + dot(gi6 * vec4(1.9863462, 1.95882157, 1.92152154, 2.10644377), gi6 * vec4(1.9863462, 1.95882157, 1.92152154, 2.10644377)) + dot(gi7 * vec4(2.48800183, 2.2152659, 2.84640717, 2.6643935), gi7 * vec4(2.48800183, 2.2152659, 2.84640717, 2.6643935)) + dot(gi8 * vec4(2.92749782, 2.51595921, 2.39732103, 2.49340593), gi8 * vec4(2.92749782, 2.51595921, 2.39732103, 2.49340593)) + dot(gi9 * vec4(2.68610196, 2.88618172, 2.575844, 2.35532732), gi9 * vec4(2.68610196, 2.88618172, 2.575844, 2.35532732)) + dot(gi10 * vec4(3.01235988, 2.59597854, 2.84418803, 0.0), gi10 * vec4(3.01235988, 2.59597854, 2.84418803, 0.0));
		int nt_i = min(u_trials, 16);
		int lo_i = clamp(int(floor((0.5 * log2(max(en_i * 0.025, 1e-30)) + 1.75) * 1.5 + 0.5)) - (nt_i - 1) / 2, 0, 16 - nt_i);
		float be_i = 1e30;
		int bi_i = 0;
		for (int k = 0; k < nt_i; k++) {
			int e = lo_i + k;
			float s = sc16(e);
			float iv = isc16(e);
			float er = 0.0;
			uint c0 = 0u, c1 = 0u, c2 = 0u, c3 = 0u;
			c0 |= uint(e + 0) << 1u;
			{
				vec4 q = clamp(roundEven(gi0 * (vec4(1.76394134, 1.76319768, 1.84226716, 2.12649027) * iv)), vec4(-32.0, -32.0, -16.0, -16.0), vec4(31.0, 31.0, 15.0, 15.0));
				vec4 d = (q) * (vec4(0.566912278, 0.567151383, 0.542809436, 0.470258441) * s) - gi0;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-32, -32, -16, -16));
				c0 |= v.x << 14u;
				c0 |= v.y << 20u;
				c0 |= v.z << 26u;
				c0 |= v.w << 31u;
				c1 |= v.w >> 1u;
			}
			{
				vec4 q = clamp(roundEven(gi1 * (vec4(1.97097978, 1.92116396, 1.9979069, 1.82644646) * iv)), vec4(-16.0, -8.0, -8.0, -8.0), vec4(15.0, 7.0, 7.0, 7.0));
				vec4 d = (q) * (vec4(0.507361876, 0.520517781, 0.500523823, 0.547511259) * s) - gi1;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-16, -8, -8, -8));
				c1 |= v.x << 4u;
				c1 |= v.y << 9u;
				c1 |= v.z << 13u;
				c1 |= v.w << 17u;
			}
			{
				vec4 q = clamp(roundEven(gi2 * (vec4(1.66760053, 2.31989438, 2.51671987, 1.62130112) * iv)), vec4(-8.0, -8.0, -8.0, -4.0), vec4(7.0, 7.0, 7.0, 3.0));
				vec4 d = (q) * (vec4(0.599663999, 0.431054106, 0.397342593, 0.616788572) * s) - gi2;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-8, -8, -8, -4));
				c1 |= v.x << 21u;
				c1 |= v.y << 25u;
				c1 |= v.z << 29u;
				c2 |= v.z >> 3u;
				c2 |= v.w << 1u;
			}
			{
				vec4 q = clamp(roundEven(gi3 * (vec4(1.86419788, 1.6955513, 2.43456661, 2.61944074) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
				vec4 d = (q) * (vec4(0.53642374, 0.589778676, 0.410750725, 0.38176088) * s) - gi3;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
				c2 |= v.x << 4u;
				c2 |= v.y << 7u;
				c2 |= v.z << 10u;
				c2 |= v.w << 13u;
			}
			{
				vec4 q = clamp(roundEven(gi4 * (vec4(2.28034045, 2.11382817, 2.1340319, 2.09534337) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
				vec4 d = (q) * (vec4(0.438531009, 0.473075349, 0.468596557, 0.477248749) * s) - gi4;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
				c2 |= v.x << 16u;
				c2 |= v.y << 19u;
				c2 |= v.z << 22u;
				c2 |= v.w << 25u;
			}
			{
				vec4 q = clamp(roundEven(gi5 * (vec4(2.78657341, 0.0, 0.0, 0.0) * iv)), vec4(-4.0, 0.0, 0.0, 0.0), vec4(3.0, 0.0, 0.0, 0.0));
				vec4 d = (q) * (vec4(0.358863684, 0.0, 0.0, 0.0) * s) - gi5;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-4, 0, 0, 0));
				c3 |= v.x << 0u;
			}
			{
				vec4 q = clamp(floor(gi6 * (vec4(1.9863462, 1.95882157, 1.92152154, 2.10644377) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.503436912, 0.510511021, 0.520420917, 0.474733773) * s) - gi6;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
				c2 |= v.x << 28u;
				c2 |= v.y << 30u;
				c3 |= v.z << 3u;
				c3 |= v.w << 5u;
			}
			{
				vec4 q = clamp(floor(gi7 * (vec4(2.48800183, 2.2152659, 2.84640717, 2.6643935) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -1.0), vec4(1.0, 1.0, 1.0, 0.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.401928964, 0.451413078, 0.351320082, 0.375319936) * s) - gi7;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -1));
				c3 |= v.x << 7u;
				c3 |= v.y << 9u;
				c3 |= v.z << 11u;
				c3 |= v.w << 13u;
			}
			{
				vec4 q = clamp(floor(gi8 * (vec4(2.92749782, 2.51595921, 2.39732103, 2.49340593) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.341588641, 0.397462723, 0.417132286, 0.401057841) * s) - gi8;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
				c3 |= v.x << 14u;
				c3 |= v.y << 16u;
				c3 |= v.z << 18u;
				c3 |= v.w << 20u;
			}
			{
				vec4 q = clamp(floor(gi9 * (vec4(2.68610196, 2.88618172, 2.575844, 2.35532732) * iv) + 0.0009765625), vec4(-2.0, -2.0, -1.0, -1.0), vec4(1.0, 1.0, 0.0, 0.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.372286687, 0.34647853, 0.388222268, 0.424569439) * s) - gi9;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -1, -1));
				c3 |= v.x << 22u;
				c3 |= v.y << 24u;
				c3 |= v.z << 26u;
				c3 |= v.w << 27u;
			}
			{
				vec4 q = clamp(floor(gi10 * (vec4(3.01235988, 2.59597854, 2.84418803, 0.0) * iv) + 0.0009765625), vec4(-2.0, -1.0, -1.0, 0.0), vec4(1.0, 0.0, 0.0, 0.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.0)) * (vec4(0.331965648, 0.385211196, 0.351594195, 0.0) * s) - gi10;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -1, 0));
				c3 |= v.x << 28u;
				c3 |= v.y << 30u;
				c3 |= v.z << 31u;
			}
			if (er < be_i) {
				be_i = er;
				bi_i = e;
				wi0 = c0;
				wi1 = c1;
				wi2 = c2;
				wi3 = c3;
			}
		}
		ierr = be_i + nk_i + dr * dr;
		wih = (uint(bi_i) << 1u) | (uint(dq) << 5u);
		wi0 |= uint(dq) << 5u;
	}
	uint w0 = wi0;
	uint w1 = wi1;
	uint w2 = wi2;
	uint w3 = wi3;
	if (u_start == 0) {
		if (texelFetch(u_dup, ivec2(0), 0).r != 0u) {
			w0 = 1u;
			w1 = 0u;
			w2 = 0u;
			w3 = 0u;
		} else if (u_inter != 0) {
		uvec2 cu0w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 0), 0).xy;
		vec4 cu00 = vec4((uvec4(cu0w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu01 = vec4((uvec4(cu0w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu1w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 1), 0).xy;
		vec4 cu10 = vec4((uvec4(cu1w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu11 = vec4((uvec4(cu1w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu2w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 2), 0).xy;
		vec4 cu20 = vec4((uvec4(cu2w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu21 = vec4((uvec4(cu2w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu3w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 3), 0).xy;
		vec4 cu30 = vec4((uvec4(cu3w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu31 = vec4((uvec4(cu3w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu4w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 4), 0).xy;
		vec4 cu40 = vec4((uvec4(cu4w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu41 = vec4((uvec4(cu4w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu5w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 5), 0).xy;
		vec4 cu50 = vec4((uvec4(cu5w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu51 = vec4((uvec4(cu5w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu6w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 6), 0).xy;
		vec4 cu60 = vec4((uvec4(cu6w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu61 = vec4((uvec4(cu6w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu7w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 7), 0).xy;
		vec4 cu70 = vec4((uvec4(cu7w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu71 = vec4((uvec4(cu7w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf0w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 0), 0).xy;
		vec4 rf00 = vec4((uvec4(rf0w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf01 = vec4((uvec4(rf0w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf1w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 1), 0).xy;
		vec4 rf10 = vec4((uvec4(rf1w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf11 = vec4((uvec4(rf1w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf2w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 2), 0).xy;
		vec4 rf20 = vec4((uvec4(rf2w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf21 = vec4((uvec4(rf2w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf3w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 3), 0).xy;
		vec4 rf30 = vec4((uvec4(rf3w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf31 = vec4((uvec4(rf3w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf4w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 4), 0).xy;
		vec4 rf40 = vec4((uvec4(rf4w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf41 = vec4((uvec4(rf4w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf5w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 5), 0).xy;
		vec4 rf50 = vec4((uvec4(rf5w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf51 = vec4((uvec4(rf5w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf6w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 6), 0).xy;
		vec4 rf60 = vec4((uvec4(rf6w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf61 = vec4((uvec4(rf6w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf7w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 7), 0).xy;
		vec4 rf70 = vec4((uvec4(rf7w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf71 = vec4((uvec4(rf7w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 xr00 = cu00 - rf00;
		vec4 xr01 = cu01 - rf01;
		vec4 xr10 = cu10 - rf10;
		vec4 xr11 = cu11 - rf11;
		vec4 xr20 = cu20 - rf20;
		vec4 xr21 = cu21 - rf21;
		vec4 xr30 = cu30 - rf30;
		vec4 xr31 = cu31 - rf31;
		vec4 xr40 = cu40 - rf40;
		vec4 xr41 = cu41 - rf41;
		vec4 xr50 = cu50 - rf50;
		vec4 xr51 = cu51 - rf51;
		vec4 xr60 = cu60 - rf60;
		vec4 xr61 = cu61 - rf61;
		vec4 xr70 = cu70 - rf70;
		vec4 xr71 = cu71 - rf71;
		uint wp0 = 0u;
		uint wp1 = 0u;
		uint wp2 = 0u;
		uint wp3 = 0u;
		float perr;
		uint wph;
		{
			vec4 Re0 = xr00 + xr01.wzyx;
			vec4 Rd0 = xr00 - xr01.wzyx;
			vec4 Rt0a = vec4(dot(Re0, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd0, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re0, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd0, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt0b = vec4(dot(Re0, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd0, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re0, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd0, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re1 = xr10 + xr11.wzyx;
			vec4 Rd1 = xr10 - xr11.wzyx;
			vec4 Rt1a = vec4(dot(Re1, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd1, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re1, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd1, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt1b = vec4(dot(Re1, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd1, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re1, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd1, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re2 = xr20 + xr21.wzyx;
			vec4 Rd2 = xr20 - xr21.wzyx;
			vec4 Rt2a = vec4(dot(Re2, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd2, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re2, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd2, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt2b = vec4(dot(Re2, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd2, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re2, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd2, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re3 = xr30 + xr31.wzyx;
			vec4 Rd3 = xr30 - xr31.wzyx;
			vec4 Rt3a = vec4(dot(Re3, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd3, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re3, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd3, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt3b = vec4(dot(Re3, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd3, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re3, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd3, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re4 = xr40 + xr41.wzyx;
			vec4 Rd4 = xr40 - xr41.wzyx;
			vec4 Rt4a = vec4(dot(Re4, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd4, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re4, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd4, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt4b = vec4(dot(Re4, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd4, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re4, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd4, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re5 = xr50 + xr51.wzyx;
			vec4 Rd5 = xr50 - xr51.wzyx;
			vec4 Rt5a = vec4(dot(Re5, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd5, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re5, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd5, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt5b = vec4(dot(Re5, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd5, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re5, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd5, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re6 = xr60 + xr61.wzyx;
			vec4 Rd6 = xr60 - xr61.wzyx;
			vec4 Rt6a = vec4(dot(Re6, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd6, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re6, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd6, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt6b = vec4(dot(Re6, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd6, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re6, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd6, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re7 = xr70 + xr71.wzyx;
			vec4 Rd7 = xr70 - xr71.wzyx;
			vec4 Rt7a = vec4(dot(Re7, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd7, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re7, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd7, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt7b = vec4(dot(Re7, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd7, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re7, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd7, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 RE0a = Rt0a + Rt7a;
			vec4 RO0a = Rt0a - Rt7a;
			vec4 RE1a = Rt1a + Rt6a;
			vec4 RO1a = Rt1a - Rt6a;
			vec4 RE2a = Rt2a + Rt5a;
			vec4 RO2a = Rt2a - Rt5a;
			vec4 RE3a = Rt3a + Rt4a;
			vec4 RO3a = Rt3a - Rt4a;
			vec4 RE0b = Rt0b + Rt7b;
			vec4 RO0b = Rt0b - Rt7b;
			vec4 RE1b = Rt1b + Rt6b;
			vec4 RO1b = Rt1b - Rt6b;
			vec4 RE2b = Rt2b + Rt5b;
			vec4 RO2b = Rt2b - Rt5b;
			vec4 RE3b = Rt3b + Rt4b;
			vec4 RO3b = Rt3b - Rt4b;
			vec4 RA0 = 0.353553391 * RE0a + 0.353553391 * RE1a + 0.353553391 * RE2a + 0.353553391 * RE3a;
			vec4 RB0 = 0.353553391 * RE0b + 0.353553391 * RE1b + 0.353553391 * RE2b + 0.353553391 * RE3b;
			vec4 RA1 = 0.49039264 * RO0a + 0.415734806 * RO1a + 0.277785117 * RO2a + 0.097545161 * RO3a;
			vec4 RB1 = 0.49039264 * RO0b + 0.415734806 * RO1b + 0.277785117 * RO2b + 0.097545161 * RO3b;
			vec4 RA2 = 0.461939766 * RE0a + 0.191341716 * RE1a + -0.191341716 * RE2a + -0.461939766 * RE3a;
			vec4 RB2 = 0.461939766 * RE0b + 0.191341716 * RE1b + -0.191341716 * RE2b + -0.461939766 * RE3b;
			vec4 RA3 = 0.415734806 * RO0a + -0.097545161 * RO1a + -0.49039264 * RO2a + -0.277785117 * RO3a;
			vec4 RB3 = 0.415734806 * RO0b + -0.097545161 * RO1b + -0.49039264 * RO2b + -0.277785117 * RO3b;
			vec4 RA4 = 0.353553391 * RE0a + -0.353553391 * RE1a + -0.353553391 * RE2a + 0.353553391 * RE3a;
			vec4 RB4 = 0.353553391 * RE0b + -0.353553391 * RE1b + -0.353553391 * RE2b + 0.353553391 * RE3b;
			vec4 RA5 = 0.277785117 * RO0a + -0.49039264 * RO1a + 0.097545161 * RO2a + 0.415734806 * RO3a;
			vec4 RB5 = 0.277785117 * RO0b + -0.49039264 * RO1b + 0.097545161 * RO2b + 0.415734806 * RO3b;
			vec4 RA6 = 0.191341716 * RE0a + -0.461939766 * RE1a + 0.461939766 * RE2a + -0.191341716 * RE3a;
			vec4 RB6 = 0.191341716 * RE0b + -0.461939766 * RE1b + 0.461939766 * RE2b + -0.191341716 * RE3b;
			vec4 RA7 = 0.097545161 * RO0a + -0.277785117 * RO1a + 0.415734806 * RO2a + -0.49039264 * RO3a;
			vec4 RB7 = 0.097545161 * RO0b + -0.277785117 * RO1b + 0.415734806 * RO2b + -0.49039264 * RO3b;
			float RDC = dot(xr00 + xr01 + xr10 + xr11 + xr20 + xr21 + xr30 + xr31 + xr40 + xr41 + xr50 + xr51 + xr60 + xr61 + xr70 + xr71, vec4(0.125));
			float nk_p = dot(vec4(RB4.w, RB5.w, RB6.z, RB6.w), vec4(RB4.w, RB5.w, RB6.z, RB6.w)) + dot(vec4(RB7.y, RB7.z, RB7.w, 0.0), vec4(RB7.y, RB7.z, RB7.w, 0.0));
			vec4 gp0 = vec4(RDC, RA0.y, RA1.x, RA2.x);
			vec4 gp1 = vec4(RA1.y, RA0.z, RA0.w, RA1.z);
			vec4 gp2 = vec4(RA2.y, RA3.x, RA2.z, RB0.x);
			vec4 gp3 = vec4(RA4.x, RA3.y, RA1.w, RB0.y);
			vec4 gp4 = vec4(RB1.x, RA2.w, RA3.z, RA4.y);
			vec4 gp5 = vec4(RA5.x, RA6.x, RA5.y, RA4.z);
			vec4 gp6 = vec4(RA3.w, RB2.x, RB1.y, RB0.z);
			vec4 gp7 = vec4(RB0.w, RB1.z, RB2.y, RB3.x);
			vec4 gp8 = vec4(RA4.w, RA5.z, RA6.y, RA7.x);
			vec4 gp9 = vec4(RA7.y, RA6.z, RA5.w, RB4.x);
			vec4 gp10 = vec4(RB3.y, RB2.z, RB1.w, RB2.w);
			vec4 gp11 = vec4(RB3.z, RB4.y, RB5.x, RA6.w);
			vec4 gp12 = vec4(RA7.z, RA7.w, RB6.x, RB5.y);
			vec4 gp13 = vec4(RB4.z, RB3.w, RB5.z, RB6.y);
			vec4 gp14 = vec4(RB7.x, 0.0, 0.0, 0.0);
			float en_p = dot(gp0 * vec4(0.884011144, 1.1029574, 1.25157985, 1.166723), gp0 * vec4(0.884011144, 1.1029574, 1.25157985, 1.166723)) + dot(gp1 * vec4(1.27367558, 1.13946147, 1.53020997, 1.66365766), gp1 * vec4(1.27367558, 1.13946147, 1.53020997, 1.66365766)) + dot(gp2 * vec4(1.58273271, 1.47045606, 1.79821153, 1.78561892), gp2 * vec4(1.58273271, 1.47045606, 1.79821153, 1.78561892)) + dot(gp3 * vec4(1.30722791, 1.38946444, 1.32090613, 1.59203424), gp3 * vec4(1.30722791, 1.38946444, 1.32090613, 1.59203424)) + dot(gp4 * vec4(1.70681714, 1.57983489, 1.52698397, 1.54247064), gp4 * vec4(1.70681714, 1.57983489, 1.52698397, 1.54247064)) + dot(gp5 * vec4(1.50906773, 1.46467751, 1.47781681, 1.95745132), gp5 * vec4(1.50906773, 1.46467751, 1.47781681, 1.95745132)) + dot(gp6 * vec4(1.4686358, 1.55051329, 1.72441183, 1.5426318), gp6 * vec4(1.4686358, 1.55051329, 1.72441183, 1.5426318)) + dot(gp7 * vec4(1.9098, 1.73585687, 2.02583799, 1.83472824), gp7 * vec4(1.9098, 1.73585687, 2.02583799, 1.83472824)) + dot(gp8 * vec4(1.81352312, 1.9005796, 1.95999526, 2.07406197), gp8 * vec4(1.81352312, 1.9005796, 1.95999526, 2.07406197)) + dot(gp9 * vec4(1.97560536, 1.78059542, 1.64263766, 1.66634472), gp9 * vec4(1.97560536, 1.78059542, 1.64263766, 1.66634472)) + dot(gp10 * vec4(1.73272676, 1.64945409, 1.98928688, 1.75077143), gp10 * vec4(1.73272676, 1.64945409, 1.98928688, 1.75077143)) + dot(gp11 * vec4(1.86871728, 1.60760326, 1.9503497, 1.70636307), gp11 * vec4(1.86871728, 1.60760326, 1.9503497, 1.70636307)) + dot(gp12 * vec4(1.92386945, 1.74103665, 1.97497956, 1.90792084), gp12 * vec4(1.92386945, 1.74103665, 1.97497956, 1.90792084)) + dot(gp13 * vec4(2.0884874, 1.91742778, 1.81131109, 1.77894346), gp13 * vec4(2.0884874, 1.91742778, 1.81131109, 1.77894346)) + dot(gp14 * vec4(1.92882875, 0.0, 0.0, 0.0), gp14 * vec4(1.92882875, 0.0, 0.0, 0.0));
			int nt_p = min(u_trials, 15);
			int lo_p = clamp(int(floor((0.5 * log2(max(en_p * 0.0175438596, 1e-30)) + 2.6) * 1.4 + 0.5)) - (nt_p - 1) / 2, 0, 15 - nt_p);
			float be_p = 1e30;
			int bi_p = 0;
			for (int k = 0; k < nt_p; k++) {
				int e = lo_p + k;
				float s = sc15(e);
				float iv = isc15(e);
				float er = 0.0;
				uint c0 = 0u, c1 = 0u, c2 = 0u, c3 = 0u;
				c0 = 1u;
				c0 |= uint(e + 1) << 1u;
				{
					vec4 q = clamp(roundEven(gp0 * (vec4(0.884011144, 1.1029574, 1.25157985, 1.166723) * iv)), vec4(-16.0, -8.0, -8.0, -4.0), vec4(15.0, 7.0, 7.0, 3.0));
					vec4 d = (q) * (vec4(1.13120746, 0.90665333, 0.79899017, 0.857101468) * s) - gp0;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-16, -8, -8, -4));
					c0 |= v.x << 5u;
					c0 |= v.y << 10u;
					c0 |= v.z << 14u;
					c0 |= v.w << 18u;
				}
				{
					vec4 q = clamp(roundEven(gp1 * (vec4(1.27367558, 1.13946147, 1.53020997, 1.66365766) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
					vec4 d = (q) * (vec4(0.785129287, 0.877607563, 0.653505086, 0.601085201) * s) - gp1;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
					c0 |= v.x << 21u;
					c0 |= v.y << 24u;
					c0 |= v.z << 27u;
					c0 |= v.w << 30u;
					c1 |= v.w >> 2u;
				}
				{
					vec4 q = clamp(roundEven(gp2 * (vec4(1.58273271, 1.47045606, 1.79821153, 1.78561892) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
					vec4 d = (q) * (vec4(0.631818621, 0.680061124, 0.556108103, 0.56002991) * s) - gp2;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
					c1 |= v.x << 1u;
					c1 |= v.y << 4u;
					c1 |= v.z << 11u;
					c1 |= v.w << 16u;
				}
				{
					vec4 q = clamp(floor(gp3 * (vec4(1.30722791, 1.38946444, 1.32090613, 1.59203424) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.764977548, 0.71970176, 0.757056068, 0.628127194) * s) - gp3;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c1 |= v.x << 7u;
					c1 |= v.y << 9u;
					c1 |= v.z << 14u;
					c1 |= v.w << 19u;
				}
				{
					vec4 q = clamp(floor(gp4 * (vec4(1.70681714, 1.57983489, 1.52698397, 1.54247064) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.585885844, 0.632977537, 0.654885724, 0.648310559) * s) - gp4;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c1 |= v.x << 21u;
					c1 |= v.y << 23u;
					c1 |= v.z << 25u;
					c1 |= v.w << 27u;
				}
				{
					vec4 q = clamp(floor(gp5 * (vec4(1.50906773, 1.46467751, 1.47781681, 1.95745132) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.662660782, 0.682744151, 0.676673858, 0.510868387) * s) - gp5;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c1 |= v.x << 29u;
					c1 |= v.y << 31u;
					c2 |= v.y >> 1u;
					c2 |= v.z << 1u;
					c2 |= v.w << 3u;
				}
				{
					vec4 q = clamp(floor(gp6 * (vec4(1.4686358, 1.55051329, 1.72441183, 1.5426318) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.680904007, 0.644947714, 0.579907874, 0.648242827) * s) - gp6;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c2 |= v.x << 5u;
					c2 |= v.y << 7u;
					c2 |= v.z << 9u;
					c2 |= v.w << 11u;
				}
				{
					vec4 q = clamp(floor(gp7 * (vec4(1.9098, 1.73585687, 2.02583799, 1.83472824) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.523615038, 0.576084363, 0.493622889, 0.545039847) * s) - gp7;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c2 |= v.x << 13u;
					c2 |= v.y << 15u;
					c2 |= v.z << 17u;
					c2 |= v.w << 19u;
				}
				{
					vec4 q = clamp(floor(gp8 * (vec4(1.81352312, 1.9005796, 1.95999526, 2.07406197) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.551412875, 0.526155285, 0.510205316, 0.482145672) * s) - gp8;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c2 |= v.x << 21u;
					c2 |= v.y << 23u;
					c2 |= v.z << 25u;
					c2 |= v.w << 27u;
				}
				{
					vec4 q = clamp(floor(gp9 * (vec4(1.97560536, 1.78059542, 1.64263766, 1.66634472) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -1.0), vec4(1.0, 1.0, 1.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.506173965, 0.561609891, 0.608776984, 0.600115924) * s) - gp9;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -1));
					c2 |= v.x << 29u;
					c2 |= v.y << 31u;
					c3 |= v.y >> 1u;
					c3 |= v.z << 1u;
					c3 |= v.w << 3u;
				}
				{
					vec4 q = clamp(floor(gp10 * (vec4(1.73272676, 1.64945409, 1.98928688, 1.75077143) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -1.0), vec4(1.0, 1.0, 1.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.577125041, 0.606261189, 0.502692703, 0.571176788) * s) - gp10;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -1));
					c3 |= v.x << 4u;
					c3 |= v.y << 6u;
					c3 |= v.z << 8u;
					c3 |= v.w << 10u;
				}
				{
					vec4 q = clamp(floor(gp11 * (vec4(1.86871728, 1.60760326, 1.9503497, 1.70636307) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.535126428, 0.622044022, 0.512728562, 0.586041749) * s) - gp11;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c3 |= v.x << 11u;
					c3 |= v.y << 13u;
					c3 |= v.z << 15u;
					c3 |= v.w << 17u;
				}
				{
					vec4 q = clamp(floor(gp12 * (vec4(1.92386945, 1.74103665, 1.97497956, 1.90792084) * iv) + 0.0009765625), vec4(-2.0, -1.0, -2.0, -2.0), vec4(1.0, 0.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.51978579, 0.574370447, 0.506334354, 0.524130761) * s) - gp12;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -2, -2));
					c3 |= v.x << 19u;
					c3 |= v.y << 21u;
					c3 |= v.z << 22u;
					c3 |= v.w << 24u;
				}
				{
					vec4 q = clamp(floor(gp13 * (vec4(2.0884874, 1.91742778, 1.81131109, 1.77894346) * iv) + 0.0009765625), vec4(-2.0, -1.0, -1.0, -1.0), vec4(1.0, 0.0, 0.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.478815433, 0.521532028, 0.552086279, 0.562131413) * s) - gp13;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -1, -1));
					c3 |= v.x << 26u;
					c3 |= v.y << 28u;
					c3 |= v.z << 29u;
					c3 |= v.w << 30u;
				}
				{
					vec4 q = clamp(floor(gp14 * (vec4(1.92882875, 0.0, 0.0, 0.0) * iv) + 0.0009765625), vec4(-1.0, 0.0, 0.0, 0.0), vec4(0.0, 0.0, 0.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.0, 0.0, 0.0)) * (vec4(0.518449343, 0.0, 0.0, 0.0) * s) - gp14;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-1, 0, 0, 0));
					c3 |= v.x << 31u;
				}
				if (er < be_p) {
					be_p = er;
					bi_p = e;
					wp0 = c0;
					wp1 = c1;
					wp2 = c2;
					wp3 = c3;
				}
			}
			float es = dot(gp0, gp0) + dot(gp1, gp1) + dot(gp2, gp2) + dot(gp3, gp3) + dot(gp4, gp4) + dot(gp5, gp5) + dot(gp6, gp6) + dot(gp7, gp7) + dot(gp8, gp8) + dot(gp9, gp9) + dot(gp10, gp10) + dot(gp11, gp11) + dot(gp12, gp12) + dot(gp13, gp13) + dot(gp14, gp14);
			if (es <= be_p * 1.1) {
				perr = es + nk_p;
				wph = 1u;
				wp0 = 1u;
				wp1 = 0u;
				wp2 = 0u;
				wp3 = 0u;
			} else {
				perr = be_p + nk_p;
				wph = 1u | (uint(bi_p + 1) << 1u);
			}
		}
		if (perr <= ierr) {
			w0 = wp0;
			w1 = wp1;
			w2 = wp2;
			w3 = wp3;
		}
	}
	}
	o = uvec4(w0, w1, w2, w3);
}
`,
		packC: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_raw;
uniform usampler2D u_ref;
uniform usampler2D u_dup;
uniform int u_start;
uniform int u_inter;
uniform uint u_seq;
uniform int u_trials;
uniform int u_plane;
uniform int u_planes;
out uvec4 o;
float sc16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 0.125 : 0.198425131) : (e < 3 ? 0.314980262 : 0.5)) : (e < 6 ? (e < 5 ? 0.793700526 : 1.25992105) : (e < 7 ? 2.0 : 3.1748021))) : (e < 12 ? (e < 10 ? (e < 9 ? 5.0396842 : 8.0) : (e < 11 ? 12.6992084 : 20.1587368)) : (e < 14 ? (e < 13 ? 32.0 : 50.7968337) : (e < 15 ? 80.6349472 : 128.0))));
}
float isc16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 8.0 : 5.0396842) : (e < 3 ? 3.1748021 : 2.0)) : (e < 6 ? (e < 5 ? 1.25992105 : 0.793700526) : (e < 7 ? 0.5 : 0.314980262))) : (e < 12 ? (e < 10 ? (e < 9 ? 0.198425131 : 0.125) : (e < 11 ? 0.0787450656 : 0.0496062829)) : (e < 14 ? (e < 13 ? 0.03125 : 0.0196862664) : (e < 15 ? 0.0124015707 : 0.0078125))));
}
float sc15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 0.125 : (e < 2 ? 0.205083839 : 0.336475048)) : (e < 5 ? (e < 4 ? 0.552044757 : 0.905723664) : (e < 6 ? 1.48599429 : 2.43802731))) : (e < 11 ? (e < 9 ? (e < 8 ? 4.0 : 6.56268285) : (e < 10 ? 10.7672015 : 17.6654322)) : (e < 13 ? (e < 12 ? 28.9831573 : 47.5518173) : (e < 14 ? 78.0168739 : 128.0))));
}
float isc15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 8.0 : (e < 2 ? 4.87605462 : 2.97198858)) : (e < 5 ? (e < 4 ? 1.81144733 : 1.10408951) : (e < 6 ? 0.672950096 : 0.410167678))) : (e < 11 ? (e < 9 ? (e < 8 ? 0.25 : 0.152376707) : (e < 10 ? 0.0928746431 : 0.056607729)) : (e < 13 ? (e < 12 ? 0.0345027973 : 0.0210296905) : (e < 14 ? 0.0128177399 : 0.0078125))));
}
void main() {
	ivec2 f = ivec2(gl_FragCoord.xy);
	int a = (f.y - 60) * 106 + f.x;
	if (a >= 1590) {
		bool st = u_start != 0;
		o = a == 1590 ? uvec4((st ? 2u : 0u) | (texelFetch(u_dup, ivec2(0), 0).r > (st ? 1u : 0u) ? 1u : 0u), u_seq, 3u, 19267u) : uvec4(0u);
		return;
	}
	ivec2 cb = ivec2(a % 53, a / 53);
	uint q0 = 0u, q1 = 0u, q2 = 0u, q3 = 0u;
	for (int p = 0; p < u_planes; p++) {
		int row0 = p == 0 ? 480 : 600;
		uvec2 ct00w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 0), 0).xy;
		vec4 ct00 = vec4((uvec4(p == 0 ? ct00w.x : ct00w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct01w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 0), 0).xy;
		vec4 ct01 = vec4((uvec4(p == 0 ? ct01w.x : ct01w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct10w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 1), 0).xy;
		vec4 ct10 = vec4((uvec4(p == 0 ? ct10w.x : ct10w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct11w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 1), 0).xy;
		vec4 ct11 = vec4((uvec4(p == 0 ? ct11w.x : ct11w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct20w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 2), 0).xy;
		vec4 ct20 = vec4((uvec4(p == 0 ? ct20w.x : ct20w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct21w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 2), 0).xy;
		vec4 ct21 = vec4((uvec4(p == 0 ? ct21w.x : ct21w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct30w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 3), 0).xy;
		vec4 ct30 = vec4((uvec4(p == 0 ? ct30w.x : ct30w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct31w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 3), 0).xy;
		vec4 ct31 = vec4((uvec4(p == 0 ? ct31w.x : ct31w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct40w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 4), 0).xy;
		vec4 ct40 = vec4((uvec4(p == 0 ? ct40w.x : ct40w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct41w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 4), 0).xy;
		vec4 ct41 = vec4((uvec4(p == 0 ? ct41w.x : ct41w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct50w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 5), 0).xy;
		vec4 ct50 = vec4((uvec4(p == 0 ? ct50w.x : ct50w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct51w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 5), 0).xy;
		vec4 ct51 = vec4((uvec4(p == 0 ? ct51w.x : ct51w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct60w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 6), 0).xy;
		vec4 ct60 = vec4((uvec4(p == 0 ? ct60w.x : ct60w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct61w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 6), 0).xy;
		vec4 ct61 = vec4((uvec4(p == 0 ? ct61w.x : ct61w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct70w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 7), 0).xy;
		vec4 ct70 = vec4((uvec4(p == 0 ? ct70w.x : ct70w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct71w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 7), 0).xy;
		vec4 ct71 = vec4((uvec4(p == 0 ? ct71w.x : ct71w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 xi00 = ct00 - 128.0;
		vec4 xi01 = ct01 - 128.0;
		vec4 xi10 = ct10 - 128.0;
		vec4 xi11 = ct11 - 128.0;
		vec4 xi20 = ct20 - 128.0;
		vec4 xi21 = ct21 - 128.0;
		vec4 xi30 = ct30 - 128.0;
		vec4 xi31 = ct31 - 128.0;
		vec4 xi40 = ct40 - 128.0;
		vec4 xi41 = ct41 - 128.0;
		vec4 xi50 = ct50 - 128.0;
		vec4 xi51 = ct51 - 128.0;
		vec4 xi60 = ct60 - 128.0;
		vec4 xi61 = ct61 - 128.0;
		vec4 xi70 = ct70 - 128.0;
		vec4 xi71 = ct71 - 128.0;
		uint wi0 = 0u;
		uint wi1 = 0u;
		float ierr;
		uint wih;
		{
			vec4 Xe0 = xi00 + xi01.wzyx;
			vec4 Xd0 = xi00 - xi01.wzyx;
			vec4 Xt0a = vec4(dot(Xe0, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd0, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe0, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd0, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt0b = vec4(dot(Xe0, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd0, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe0, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd0, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe1 = xi10 + xi11.wzyx;
			vec4 Xd1 = xi10 - xi11.wzyx;
			vec4 Xt1a = vec4(dot(Xe1, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd1, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe1, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd1, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt1b = vec4(dot(Xe1, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd1, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe1, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd1, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe2 = xi20 + xi21.wzyx;
			vec4 Xd2 = xi20 - xi21.wzyx;
			vec4 Xt2a = vec4(dot(Xe2, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd2, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe2, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd2, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt2b = vec4(dot(Xe2, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd2, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe2, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd2, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe3 = xi30 + xi31.wzyx;
			vec4 Xd3 = xi30 - xi31.wzyx;
			vec4 Xt3a = vec4(dot(Xe3, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd3, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe3, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd3, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt3b = vec4(dot(Xe3, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd3, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe3, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd3, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe4 = xi40 + xi41.wzyx;
			vec4 Xd4 = xi40 - xi41.wzyx;
			vec4 Xt4a = vec4(dot(Xe4, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd4, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe4, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd4, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt4b = vec4(dot(Xe4, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd4, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe4, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd4, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe5 = xi50 + xi51.wzyx;
			vec4 Xd5 = xi50 - xi51.wzyx;
			vec4 Xt5a = vec4(dot(Xe5, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd5, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe5, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd5, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt5b = vec4(dot(Xe5, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd5, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe5, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd5, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe6 = xi60 + xi61.wzyx;
			vec4 Xd6 = xi60 - xi61.wzyx;
			vec4 Xt6a = vec4(dot(Xe6, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd6, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe6, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd6, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt6b = vec4(dot(Xe6, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd6, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe6, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd6, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe7 = xi70 + xi71.wzyx;
			vec4 Xd7 = xi70 - xi71.wzyx;
			vec4 Xt7a = vec4(dot(Xe7, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd7, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe7, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd7, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt7b = vec4(dot(Xe7, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd7, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe7, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd7, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 XE0a = Xt0a + Xt7a;
			vec4 XO0a = Xt0a - Xt7a;
			vec4 XE1a = Xt1a + Xt6a;
			vec4 XO1a = Xt1a - Xt6a;
			vec4 XE2a = Xt2a + Xt5a;
			vec4 XO2a = Xt2a - Xt5a;
			vec4 XE3a = Xt3a + Xt4a;
			vec4 XO3a = Xt3a - Xt4a;
			vec4 XE0b = Xt0b + Xt7b;
			vec4 XO0b = Xt0b - Xt7b;
			vec4 XE1b = Xt1b + Xt6b;
			vec4 XO1b = Xt1b - Xt6b;
			vec4 XE2b = Xt2b + Xt5b;
			vec4 XO2b = Xt2b - Xt5b;
			vec4 XE3b = Xt3b + Xt4b;
			vec4 XO3b = Xt3b - Xt4b;
			vec4 XA0 = 0.353553391 * XE0a + 0.353553391 * XE1a + 0.353553391 * XE2a + 0.353553391 * XE3a;
			vec4 XB0 = 0.353553391 * XE0b + 0.353553391 * XE1b + 0.353553391 * XE2b + 0.353553391 * XE3b;
			vec4 XA1 = 0.49039264 * XO0a + 0.415734806 * XO1a + 0.277785117 * XO2a + 0.097545161 * XO3a;
			vec4 XB1 = 0.49039264 * XO0b + 0.415734806 * XO1b + 0.277785117 * XO2b + 0.097545161 * XO3b;
			vec4 XA2 = 0.461939766 * XE0a + 0.191341716 * XE1a + -0.191341716 * XE2a + -0.461939766 * XE3a;
			vec4 XB2 = 0.461939766 * XE0b + 0.191341716 * XE1b + -0.191341716 * XE2b + -0.461939766 * XE3b;
			vec4 XA3 = 0.415734806 * XO0a + -0.097545161 * XO1a + -0.49039264 * XO2a + -0.277785117 * XO3a;
			vec4 XB3 = 0.415734806 * XO0b + -0.097545161 * XO1b + -0.49039264 * XO2b + -0.277785117 * XO3b;
			vec4 XA4 = 0.353553391 * XE0a + -0.353553391 * XE1a + -0.353553391 * XE2a + 0.353553391 * XE3a;
			vec4 XB4 = 0.353553391 * XE0b + -0.353553391 * XE1b + -0.353553391 * XE2b + 0.353553391 * XE3b;
			vec4 XA5 = 0.277785117 * XO0a + -0.49039264 * XO1a + 0.097545161 * XO2a + 0.415734806 * XO3a;
			vec4 XB5 = 0.277785117 * XO0b + -0.49039264 * XO1b + 0.097545161 * XO2b + 0.415734806 * XO3b;
			vec4 XA6 = 0.191341716 * XE0a + -0.461939766 * XE1a + 0.461939766 * XE2a + -0.191341716 * XE3a;
			vec4 XB6 = 0.191341716 * XE0b + -0.461939766 * XE1b + 0.461939766 * XE2b + -0.191341716 * XE3b;
			vec4 XA7 = 0.097545161 * XO0a + -0.277785117 * XO1a + 0.415734806 * XO2a + -0.49039264 * XO3a;
			vec4 XB7 = 0.097545161 * XO0b + -0.277785117 * XO1b + 0.415734806 * XO2b + -0.49039264 * XO3b;
			float XDC = dot(xi00 + xi01 + xi10 + xi11 + xi20 + xi21 + xi30 + xi31 + xi40 + xi41 + xi50 + xi51 + xi60 + xi61 + xi70 + xi71, vec4(0.125));
			float dq = clamp(floor((XDC - -1024.0) * 0.125), 0.0, 255.0);
			float dr = (dq + 0.5) * 8.0 + -1024.0 - XDC;
			float nk_i = dot(vec4(XB0.w, XB1.y, XB1.z, XB1.w), vec4(XB0.w, XB1.y, XB1.z, XB1.w)) + dot(vec4(XB2.x, XB2.y, XB2.z, XB2.w), vec4(XB2.x, XB2.y, XB2.z, XB2.w)) + dot(vec4(XB3.x, XB3.y, XB3.z, XB3.w), vec4(XB3.x, XB3.y, XB3.z, XB3.w)) + dot(vec4(XA4.w, XB4.x, XB4.y, XB4.z), vec4(XA4.w, XB4.x, XB4.y, XB4.z)) + dot(vec4(XB4.w, XA5.y, XA5.z, XA5.w), vec4(XB4.w, XA5.y, XA5.z, XA5.w)) + dot(vec4(XB5.x, XB5.y, XB5.z, XB5.w), vec4(XB5.x, XB5.y, XB5.z, XB5.w)) + dot(vec4(XA6.y, XA6.z, XA6.w, XB6.x), vec4(XA6.y, XA6.z, XA6.w, XB6.x)) + dot(vec4(XB6.y, XB6.z, XB6.w, XA7.x), vec4(XB6.y, XB6.z, XB6.w, XA7.x)) + dot(vec4(XA7.y, XA7.z, XA7.w, XB7.x), vec4(XA7.y, XA7.z, XA7.w, XB7.x)) + dot(vec4(XB7.y, XB7.z, XB7.w, 0.0), vec4(XB7.y, XB7.z, XB7.w, 0.0));
			vec4 gi0 = vec4(XA0.y, XA1.x, XA2.x, XA1.y);
			vec4 gi1 = vec4(XA0.z, XA0.w, XA1.z, XA2.y);
			vec4 gi2 = vec4(XA3.x, 0.0, 0.0, 0.0);
			vec4 gi3 = vec4(XA4.x, XA3.y, XA2.z, XA1.w);
			vec4 gi4 = vec4(XB0.x, XB0.y, XB1.x, XA2.w);
			vec4 gi5 = vec4(XA3.z, XA4.y, XA5.x, XA6.x);
			vec4 gi6 = vec4(XA4.z, XA3.w, XB0.z, 0.0);
			float en_i = dot(gi0 * vec4(0.848081925, 0.827656159, 0.939414067, 1.02739801), gi0 * vec4(0.848081925, 0.827656159, 0.939414067, 1.02739801)) + dot(gi1 * vec4(0.934374697, 1.43189455, 1.55792429, 1.53762729), gi1 * vec4(0.934374697, 1.43189455, 1.55792429, 1.53762729)) + dot(gi2 * vec4(1.42164511, 0.0, 0.0, 0.0), gi2 * vec4(1.42164511, 0.0, 0.0, 0.0)) + dot(gi3 * vec4(1.22834282, 1.42957593, 1.40667923, 1.45645664), gi3 * vec4(1.22834282, 1.42957593, 1.40667923, 1.45645664)) + dot(gi4 * vec4(1.21190198, 1.63370393, 1.37346314, 1.38804318), gi4 * vec4(1.21190198, 1.63370393, 1.37346314, 1.38804318)) + dot(gi5 * vec4(1.38568676, 1.3307298, 1.63761845, 1.56521866), gi5 * vec4(1.38568676, 1.3307298, 1.63761845, 1.56521866)) + dot(gi6 * vec4(1.64204522, 1.64831488, 1.54242666, 0.0), gi6 * vec4(1.64204522, 1.64831488, 1.54242666, 0.0));
			int nt_i = min(u_trials, 16);
			int lo_i = clamp(int(floor((0.5 * log2(max(en_i * 0.0416666667, 1e-30)) + 2.75) * 1.5 + 0.5)) - (nt_i - 1) / 2, 0, 16 - nt_i);
			float be_i = 1e30;
			int bi_i = 0;
			for (int k = 0; k < nt_i; k++) {
				int e = lo_i + k;
				float s = sc16(e);
				float iv = isc16(e);
				float er = 0.0;
				uint c0 = 0u, c1 = 0u;
				c0 |= uint(e + 0) << 1u;
				{
					vec4 q = clamp(roundEven(gi0 * (vec4(0.848081925, 0.827656159, 0.939414067, 1.02739801) * iv)), vec4(-8.0, -8.0, -4.0, -4.0), vec4(7.0, 7.0, 3.0, 3.0));
					vec4 d = (q) * (vec4(1.17913137, 1.20823121, 1.06449332, 0.973332623) * s) - gi0;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-8, -8, -4, -4));
					c0 |= v.x << 13u;
					c0 |= v.y << 17u;
					c0 |= v.z << 21u;
					c0 |= v.w << 24u;
				}
				{
					vec4 q = clamp(roundEven(gi1 * (vec4(0.934374697, 1.43189455, 1.55792429, 1.53762729) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
					vec4 d = (q) * (vec4(1.07023446, 0.69837545, 0.641879714, 0.65035266) * s) - gi1;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
					c0 |= v.x << 27u;
					c0 |= v.y << 30u;
					c1 |= v.y >> 2u;
					c1 |= v.z << 1u;
					c1 |= v.w << 4u;
				}
				{
					vec4 q = clamp(roundEven(gi2 * (vec4(1.42164511, 0.0, 0.0, 0.0) * iv)), vec4(-4.0, 0.0, 0.0, 0.0), vec4(3.0, 0.0, 0.0, 0.0));
					vec4 d = (q) * (vec4(0.703410429, 0.0, 0.0, 0.0) * s) - gi2;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-4, 0, 0, 0));
					c1 |= v.x << 7u;
				}
				{
					vec4 q = clamp(floor(gi3 * (vec4(1.22834282, 1.42957593, 1.40667923, 1.45645664) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.814104977, 0.699508142, 0.710894123, 0.686597851) * s) - gi3;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c1 |= v.x << 10u;
					c1 |= v.y << 12u;
					c1 |= v.z << 14u;
					c1 |= v.w << 16u;
				}
				{
					vec4 q = clamp(floor(gi4 * (vec4(1.21190198, 1.63370393, 1.37346314, 1.38804318) * iv) + 0.0009765625), vec4(-2.0, -2.0, -1.0, -1.0), vec4(1.0, 1.0, 0.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.825149239, 0.612106014, 0.72808652, 0.720438681) * s) - gi4;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -1, -1));
					c1 |= v.x << 18u;
					c1 |= v.y << 20u;
					c1 |= v.z << 22u;
					c1 |= v.w << 23u;
				}
				{
					vec4 q = clamp(floor(gi5 * (vec4(1.38568676, 1.3307298, 1.63761845, 1.56521866) * iv) + 0.0009765625), vec4(-1.0, -1.0, -2.0, -1.0), vec4(0.0, 0.0, 1.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.721663821, 0.751467354, 0.610642852, 0.638888369) * s) - gi5;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -2, -1));
					c1 |= v.x << 24u;
					c1 |= v.y << 25u;
					c1 |= v.z << 26u;
					c1 |= v.w << 28u;
				}
				{
					vec4 q = clamp(floor(gi6 * (vec4(1.64204522, 1.64831488, 1.54242666, 0.0) * iv) + 0.0009765625), vec4(-1.0, -1.0, -1.0, 0.0), vec4(0.0, 0.0, 0.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.0)) * (vec4(0.608996625, 0.606680199, 0.648329044, 0.0) * s) - gi6;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -1, 0));
					c1 |= v.x << 29u;
					c1 |= v.y << 30u;
					c1 |= v.z << 31u;
				}
				if (er < be_i) {
					be_i = er;
					bi_i = e;
					wi0 = c0;
					wi1 = c1;
				}
			}
			ierr = be_i + nk_i + dr * dr;
			wih = (uint(bi_i) << 1u) | (uint(dq) << 5u);
			wi0 |= uint(dq) << 5u;
		}
		uint w0 = wi0;
		uint w1 = wi1;
		if (u_start == 0) {
			if (texelFetch(u_dup, ivec2(0), 0).r != 0u) {
				w0 = 1u;
				w1 = 0u;
			} else if (u_inter != 0) {
			uvec2 cu00w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 0), 0).xy;
			vec4 cu00 = vec4((uvec4(p == 0 ? cu00w.x : cu00w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu01w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 0), 0).xy;
			vec4 cu01 = vec4((uvec4(p == 0 ? cu01w.x : cu01w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu10w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 1), 0).xy;
			vec4 cu10 = vec4((uvec4(p == 0 ? cu10w.x : cu10w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu11w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 1), 0).xy;
			vec4 cu11 = vec4((uvec4(p == 0 ? cu11w.x : cu11w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu20w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 2), 0).xy;
			vec4 cu20 = vec4((uvec4(p == 0 ? cu20w.x : cu20w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu21w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 2), 0).xy;
			vec4 cu21 = vec4((uvec4(p == 0 ? cu21w.x : cu21w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu30w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 3), 0).xy;
			vec4 cu30 = vec4((uvec4(p == 0 ? cu30w.x : cu30w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu31w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 3), 0).xy;
			vec4 cu31 = vec4((uvec4(p == 0 ? cu31w.x : cu31w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu40w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 4), 0).xy;
			vec4 cu40 = vec4((uvec4(p == 0 ? cu40w.x : cu40w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu41w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 4), 0).xy;
			vec4 cu41 = vec4((uvec4(p == 0 ? cu41w.x : cu41w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu50w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 5), 0).xy;
			vec4 cu50 = vec4((uvec4(p == 0 ? cu50w.x : cu50w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu51w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 5), 0).xy;
			vec4 cu51 = vec4((uvec4(p == 0 ? cu51w.x : cu51w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu60w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 6), 0).xy;
			vec4 cu60 = vec4((uvec4(p == 0 ? cu60w.x : cu60w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu61w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 6), 0).xy;
			vec4 cu61 = vec4((uvec4(p == 0 ? cu61w.x : cu61w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu70w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 480 + cb.y * 8 + 7), 0).xy;
			vec4 cu70 = vec4((uvec4(p == 0 ? cu70w.x : cu70w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu71w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 480 + cb.y * 8 + 7), 0).xy;
			vec4 cu71 = vec4((uvec4(p == 0 ? cu71w.x : cu71w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf0w = texelFetch(u_ref, ivec2(0 + cb.x, row0 + cb.y * 4 + 0), 0).xy;
			vec4 rf00 = vec4((uvec4(rf0w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf01 = vec4((uvec4(rf0w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf1w = texelFetch(u_ref, ivec2(53 + cb.x, row0 + cb.y * 4 + 0), 0).xy;
			vec4 rf10 = vec4((uvec4(rf1w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf11 = vec4((uvec4(rf1w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf2w = texelFetch(u_ref, ivec2(0 + cb.x, row0 + cb.y * 4 + 1), 0).xy;
			vec4 rf20 = vec4((uvec4(rf2w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf21 = vec4((uvec4(rf2w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf3w = texelFetch(u_ref, ivec2(53 + cb.x, row0 + cb.y * 4 + 1), 0).xy;
			vec4 rf30 = vec4((uvec4(rf3w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf31 = vec4((uvec4(rf3w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf4w = texelFetch(u_ref, ivec2(0 + cb.x, row0 + cb.y * 4 + 2), 0).xy;
			vec4 rf40 = vec4((uvec4(rf4w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf41 = vec4((uvec4(rf4w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf5w = texelFetch(u_ref, ivec2(53 + cb.x, row0 + cb.y * 4 + 2), 0).xy;
			vec4 rf50 = vec4((uvec4(rf5w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf51 = vec4((uvec4(rf5w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf6w = texelFetch(u_ref, ivec2(0 + cb.x, row0 + cb.y * 4 + 3), 0).xy;
			vec4 rf60 = vec4((uvec4(rf6w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf61 = vec4((uvec4(rf6w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf7w = texelFetch(u_ref, ivec2(53 + cb.x, row0 + cb.y * 4 + 3), 0).xy;
			vec4 rf70 = vec4((uvec4(rf7w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf71 = vec4((uvec4(rf7w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 xr00 = cu00 - rf00;
			vec4 xr01 = cu01 - rf01;
			vec4 xr10 = cu10 - rf10;
			vec4 xr11 = cu11 - rf11;
			vec4 xr20 = cu20 - rf20;
			vec4 xr21 = cu21 - rf21;
			vec4 xr30 = cu30 - rf30;
			vec4 xr31 = cu31 - rf31;
			vec4 xr40 = cu40 - rf40;
			vec4 xr41 = cu41 - rf41;
			vec4 xr50 = cu50 - rf50;
			vec4 xr51 = cu51 - rf51;
			vec4 xr60 = cu60 - rf60;
			vec4 xr61 = cu61 - rf61;
			vec4 xr70 = cu70 - rf70;
			vec4 xr71 = cu71 - rf71;
			uint wp0 = 0u;
			uint wp1 = 0u;
			float perr;
			uint wph;
			{
				vec4 Re0 = xr00 + xr01.wzyx;
				vec4 Rd0 = xr00 - xr01.wzyx;
				vec4 Rt0a = vec4(dot(Re0, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd0, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re0, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd0, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt0b = vec4(dot(Re0, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd0, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re0, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd0, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re1 = xr10 + xr11.wzyx;
				vec4 Rd1 = xr10 - xr11.wzyx;
				vec4 Rt1a = vec4(dot(Re1, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd1, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re1, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd1, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt1b = vec4(dot(Re1, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd1, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re1, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd1, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re2 = xr20 + xr21.wzyx;
				vec4 Rd2 = xr20 - xr21.wzyx;
				vec4 Rt2a = vec4(dot(Re2, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd2, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re2, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd2, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt2b = vec4(dot(Re2, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd2, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re2, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd2, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re3 = xr30 + xr31.wzyx;
				vec4 Rd3 = xr30 - xr31.wzyx;
				vec4 Rt3a = vec4(dot(Re3, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd3, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re3, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd3, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt3b = vec4(dot(Re3, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd3, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re3, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd3, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re4 = xr40 + xr41.wzyx;
				vec4 Rd4 = xr40 - xr41.wzyx;
				vec4 Rt4a = vec4(dot(Re4, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd4, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re4, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd4, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt4b = vec4(dot(Re4, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd4, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re4, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd4, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re5 = xr50 + xr51.wzyx;
				vec4 Rd5 = xr50 - xr51.wzyx;
				vec4 Rt5a = vec4(dot(Re5, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd5, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re5, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd5, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt5b = vec4(dot(Re5, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd5, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re5, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd5, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re6 = xr60 + xr61.wzyx;
				vec4 Rd6 = xr60 - xr61.wzyx;
				vec4 Rt6a = vec4(dot(Re6, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd6, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re6, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd6, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt6b = vec4(dot(Re6, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd6, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re6, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd6, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re7 = xr70 + xr71.wzyx;
				vec4 Rd7 = xr70 - xr71.wzyx;
				vec4 Rt7a = vec4(dot(Re7, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd7, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re7, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd7, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt7b = vec4(dot(Re7, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd7, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re7, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd7, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 RE0a = Rt0a + Rt7a;
				vec4 RO0a = Rt0a - Rt7a;
				vec4 RE1a = Rt1a + Rt6a;
				vec4 RO1a = Rt1a - Rt6a;
				vec4 RE2a = Rt2a + Rt5a;
				vec4 RO2a = Rt2a - Rt5a;
				vec4 RE3a = Rt3a + Rt4a;
				vec4 RO3a = Rt3a - Rt4a;
				vec4 RE0b = Rt0b + Rt7b;
				vec4 RO0b = Rt0b - Rt7b;
				vec4 RE1b = Rt1b + Rt6b;
				vec4 RO1b = Rt1b - Rt6b;
				vec4 RE2b = Rt2b + Rt5b;
				vec4 RO2b = Rt2b - Rt5b;
				vec4 RE3b = Rt3b + Rt4b;
				vec4 RO3b = Rt3b - Rt4b;
				vec4 RA0 = 0.353553391 * RE0a + 0.353553391 * RE1a + 0.353553391 * RE2a + 0.353553391 * RE3a;
				vec4 RB0 = 0.353553391 * RE0b + 0.353553391 * RE1b + 0.353553391 * RE2b + 0.353553391 * RE3b;
				vec4 RA1 = 0.49039264 * RO0a + 0.415734806 * RO1a + 0.277785117 * RO2a + 0.097545161 * RO3a;
				vec4 RB1 = 0.49039264 * RO0b + 0.415734806 * RO1b + 0.277785117 * RO2b + 0.097545161 * RO3b;
				vec4 RA2 = 0.461939766 * RE0a + 0.191341716 * RE1a + -0.191341716 * RE2a + -0.461939766 * RE3a;
				vec4 RB2 = 0.461939766 * RE0b + 0.191341716 * RE1b + -0.191341716 * RE2b + -0.461939766 * RE3b;
				vec4 RA3 = 0.415734806 * RO0a + -0.097545161 * RO1a + -0.49039264 * RO2a + -0.277785117 * RO3a;
				vec4 RB3 = 0.415734806 * RO0b + -0.097545161 * RO1b + -0.49039264 * RO2b + -0.277785117 * RO3b;
				vec4 RA4 = 0.353553391 * RE0a + -0.353553391 * RE1a + -0.353553391 * RE2a + 0.353553391 * RE3a;
				vec4 RB4 = 0.353553391 * RE0b + -0.353553391 * RE1b + -0.353553391 * RE2b + 0.353553391 * RE3b;
				vec4 RA5 = 0.277785117 * RO0a + -0.49039264 * RO1a + 0.097545161 * RO2a + 0.415734806 * RO3a;
				vec4 RB5 = 0.277785117 * RO0b + -0.49039264 * RO1b + 0.097545161 * RO2b + 0.415734806 * RO3b;
				vec4 RA6 = 0.191341716 * RE0a + -0.461939766 * RE1a + 0.461939766 * RE2a + -0.191341716 * RE3a;
				vec4 RB6 = 0.191341716 * RE0b + -0.461939766 * RE1b + 0.461939766 * RE2b + -0.191341716 * RE3b;
				vec4 RA7 = 0.097545161 * RO0a + -0.277785117 * RO1a + 0.415734806 * RO2a + -0.49039264 * RO3a;
				vec4 RB7 = 0.097545161 * RO0b + -0.277785117 * RO1b + 0.415734806 * RO2b + -0.49039264 * RO3b;
				float RDC = dot(xr00 + xr01 + xr10 + xr11 + xr20 + xr21 + xr30 + xr31 + xr40 + xr41 + xr50 + xr51 + xr60 + xr61 + xr70 + xr71, vec4(0.125));
				float nk_p = dot(vec4(RB1.w, RB2.z, RB2.w, RB3.y), vec4(RB1.w, RB2.z, RB2.w, RB3.y)) + dot(vec4(RB3.z, RB3.w, RB4.x, RB4.y), vec4(RB3.z, RB3.w, RB4.x, RB4.y)) + dot(vec4(RB4.z, RB4.w, RA5.w, RB5.x), vec4(RB4.z, RB4.w, RA5.w, RB5.x)) + dot(vec4(RB5.y, RB5.z, RB5.w, RA6.z), vec4(RB5.y, RB5.z, RB5.w, RA6.z)) + dot(vec4(RA6.w, RB6.x, RB6.y, RB6.z), vec4(RA6.w, RB6.x, RB6.y, RB6.z)) + dot(vec4(RB6.w, RA7.y, RA7.z, RA7.w), vec4(RB6.w, RA7.y, RA7.z, RA7.w)) + dot(vec4(RB7.x, RB7.y, RB7.z, RB7.w), vec4(RB7.x, RB7.y, RB7.z, RB7.w));
				vec4 gp0 = vec4(RDC, RA0.y, RA1.x, RA2.x);
				vec4 gp1 = vec4(RA1.y, RA0.z, 0.0, 0.0);
				vec4 gp2 = vec4(RA0.w, RA1.z, RA2.y, RA3.x);
				vec4 gp3 = vec4(RA4.x, RA3.y, RA2.z, RA1.w);
				vec4 gp4 = vec4(RB0.x, RB0.y, RB1.x, RA2.w);
				vec4 gp5 = vec4(RA3.z, RA4.y, RA5.x, RA6.x);
				vec4 gp6 = vec4(RA5.y, RA4.z, RA3.w, RB2.x);
				vec4 gp7 = vec4(RB1.y, RB0.z, RB0.w, RB1.z);
				vec4 gp8 = vec4(RB2.y, RB3.x, RA4.w, RA5.z);
				vec4 gp9 = vec4(RA6.y, RA7.x, 0.0, 0.0);
				float en_p = dot(gp0 * vec4(1.00106165, 1.3082737, 0.972695251, 1.5041705), gp0 * vec4(1.00106165, 1.3082737, 0.972695251, 1.5041705)) + dot(gp1 * vec4(1.50312224, 1.2799003, 0.0, 0.0), gp1 * vec4(1.50312224, 1.2799003, 0.0, 0.0)) + dot(gp2 * vec4(1.24364219, 1.45654239, 1.50556572, 1.52282375), gp2 * vec4(1.24364219, 1.45654239, 1.50556572, 1.52282375)) + dot(gp3 * vec4(1.65173653, 1.43178131, 1.36007202, 1.33350628), gp3 * vec4(1.65173653, 1.43178131, 1.36007202, 1.33350628)) + dot(gp4 * vec4(1.33227601, 1.30472899, 1.65561981, 1.34258999), gp4 * vec4(1.33227601, 1.30472899, 1.65561981, 1.34258999)) + dot(gp5 * vec4(1.39455058, 1.35210797, 1.62807946, 1.54074582), gp5 * vec4(1.39455058, 1.35210797, 1.62807946, 1.54074582)) + dot(gp6 * vec4(1.35878615, 1.62479133, 1.60677993, 1.53768267), gp6 * vec4(1.35878615, 1.62479133, 1.60677993, 1.53768267)) + dot(gp7 * vec4(1.68871708, 1.30906828, 1.37438101, 1.54717781), gp7 * vec4(1.68871708, 1.30906828, 1.37438101, 1.54717781)) + dot(gp8 * vec4(1.50833318, 1.49064451, 1.51793102, 1.57105452), gp8 * vec4(1.50833318, 1.49064451, 1.51793102, 1.57105452)) + dot(gp9 * vec4(1.61798035, 1.55031714, 0.0, 0.0), gp9 * vec4(1.61798035, 1.55031714, 0.0, 0.0));
				int nt_p = min(u_trials, 15);
				int lo_p = clamp(int(floor((0.5 * log2(max(en_p * 0.0277777778, 1e-30)) + 2.5) * 1.4 + 0.5)) - (nt_p - 1) / 2, 0, 15 - nt_p);
				float be_p = 1e30;
				int bi_p = 0;
				for (int k = 0; k < nt_p; k++) {
					int e = lo_p + k;
					float s = sc15(e);
					float iv = isc15(e);
					float er = 0.0;
					uint c0 = 0u, c1 = 0u;
					c0 = 1u;
					c0 |= uint(e + 1) << 1u;
					{
						vec4 q = clamp(roundEven(gp0 * (vec4(1.00106165, 1.3082737, 0.972695251, 1.5041705) * iv)), vec4(-16.0, -8.0, -4.0, -4.0), vec4(15.0, 7.0, 3.0, 3.0));
						vec4 d = (q) * (vec4(0.998939478, 0.764366047, 1.02807123, 0.664818252) * s) - gp0;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-16, -8, -4, -4));
						c0 |= v.x << 5u;
						c0 |= v.y << 10u;
						c0 |= v.z << 14u;
						c0 |= v.w << 17u;
					}
					{
						vec4 q = clamp(roundEven(gp1 * (vec4(1.50312224, 1.2799003, 0.0, 0.0) * iv)), vec4(-4.0, -4.0, 0.0, 0.0), vec4(3.0, 3.0, 0.0, 0.0));
						vec4 d = (q) * (vec4(0.665281885, 0.781310858, 0.0, 0.0) * s) - gp1;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, 0, 0));
						c0 |= v.x << 20u;
						c0 |= v.y << 23u;
					}
					{
						vec4 q = clamp(floor(gp2 * (vec4(1.24364219, 1.45654239, 1.50556572, 1.52282375) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.804089801, 0.686557432, 0.664202159, 0.656674813) * s) - gp2;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
						c0 |= v.x << 26u;
						c0 |= v.y << 28u;
						c0 |= v.z << 30u;
						c1 |= v.w << 0u;
					}
					{
						vec4 q = clamp(floor(gp3 * (vec4(1.65173653, 1.43178131, 1.36007202, 1.33350628) * iv) + 0.0009765625), vec4(-2.0, -1.0, -1.0, -1.0), vec4(1.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.605423434, 0.698430684, 0.735255183, 0.74990273) * s) - gp3;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -1, -1));
						c1 |= v.x << 2u;
						c1 |= v.y << 4u;
						c1 |= v.z << 5u;
						c1 |= v.w << 6u;
					}
					{
						vec4 q = clamp(floor(gp4 * (vec4(1.33227601, 1.30472899, 1.65561981, 1.34258999) * iv) + 0.0009765625), vec4(-2.0, -1.0, -2.0, -1.0), vec4(1.0, 0.0, 1.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.750595215, 0.766442692, 0.604003402, 0.744829032) * s) - gp4;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -2, -1));
						c1 |= v.x << 7u;
						c1 |= v.y << 9u;
						c1 |= v.z << 10u;
						c1 |= v.w << 12u;
					}
					{
						vec4 q = clamp(floor(gp5 * (vec4(1.39455058, 1.35210797, 1.62807946, 1.54074582) * iv) + 0.0009765625), vec4(-1.0, -1.0, -1.0, -1.0), vec4(0.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.717076896, 0.739585909, 0.614220634, 0.649036321) * s) - gp5;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -1, -1));
						c1 |= v.x << 13u;
						c1 |= v.y << 14u;
						c1 |= v.z << 15u;
						c1 |= v.w << 16u;
					}
					{
						vec4 q = clamp(floor(gp6 * (vec4(1.35878615, 1.62479133, 1.60677993, 1.53768267) * iv) + 0.0009765625), vec4(-1.0, -1.0, -1.0, -1.0), vec4(0.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.73595098, 0.615463648, 0.622362766, 0.650329239) * s) - gp6;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -1, -1));
						c1 |= v.x << 17u;
						c1 |= v.y << 18u;
						c1 |= v.z << 19u;
						c1 |= v.w << 20u;
					}
					{
						vec4 q = clamp(floor(gp7 * (vec4(1.68871708, 1.30906828, 1.37438101, 1.54717781) * iv) + 0.0009765625), vec4(-2.0, -1.0, -1.0, -1.0), vec4(1.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.592165502, 0.763902094, 0.727600272, 0.64633812) * s) - gp7;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -1, -1));
						c1 |= v.x << 21u;
						c1 |= v.y << 23u;
						c1 |= v.z << 24u;
						c1 |= v.w << 25u;
					}
					{
						vec4 q = clamp(floor(gp8 * (vec4(1.50833318, 1.49064451, 1.51793102, 1.57105452) * iv) + 0.0009765625), vec4(-1.0, -1.0, -1.0, -1.0), vec4(0.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.662983495, 0.670850756, 0.658791464, 0.636515146) * s) - gp8;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -1, -1));
						c1 |= v.x << 26u;
						c1 |= v.y << 27u;
						c1 |= v.z << 28u;
						c1 |= v.w << 29u;
					}
					{
						vec4 q = clamp(floor(gp9 * (vec4(1.61798035, 1.55031714, 0.0, 0.0) * iv) + 0.0009765625), vec4(-1.0, -1.0, 0.0, 0.0), vec4(0.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.0, 0.0)) * (vec4(0.618054477, 0.645029312, 0.0, 0.0) * s) - gp9;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, 0, 0));
						c1 |= v.x << 30u;
						c1 |= v.y << 31u;
					}
					if (er < be_p) {
						be_p = er;
						bi_p = e;
						wp0 = c0;
						wp1 = c1;
					}
				}
				float es = dot(gp0, gp0) + dot(gp1, gp1) + dot(gp2, gp2) + dot(gp3, gp3) + dot(gp4, gp4) + dot(gp5, gp5) + dot(gp6, gp6) + dot(gp7, gp7) + dot(gp8, gp8) + dot(gp9, gp9);
				if (es <= be_p * 1.1) {
					perr = es + nk_p;
					wph = 1u;
					wp0 = 1u;
					wp1 = 0u;
				} else {
					perr = be_p + nk_p;
					wph = 1u | (uint(bi_p + 1) << 1u);
				}
			}
			if (perr <= ierr) {
				w0 = wp0;
				w1 = wp1;
			}
		}
		}
		if (p == 0) {
			q0 = w0;
			q1 = w1;
		} else {
			q2 = w0;
			q3 = w1;
		}
	}
	o = uvec4(q0, q1, q2, q3);
}
`,
		decode: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_code;
uniform usampler2D u_ref;
out uvec4 o;
int pe16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? -3 : -3) : (e < 3 ? -2 : -1)) : (e < 6 ? (e < 5 ? -1 : 0) : (e < 7 ? 1 : 1))) : (e < 12 ? (e < 10 ? (e < 9 ? 2 : 3) : (e < 11 ? 3 : 4)) : (e < 14 ? (e < 13 ? 5 : 5) : (e < 15 ? 6 : 7))));
}
int me16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 16384 : 26008) : (e < 3 ? 20643 : 16384)) : (e < 6 ? (e < 5 ? 26008 : 20643) : (e < 7 ? 16384 : 26008))) : (e < 12 ? (e < 10 ? (e < 9 ? 20643 : 16384) : (e < 11 ? 26008 : 20643)) : (e < 14 ? (e < 13 ? 16384 : 26008) : (e < 15 ? 20643 : 16384))));
}
int pe15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? -3 : (e < 2 ? -3 : -2)) : (e < 5 ? (e < 4 ? -1 : -1) : (e < 6 ? 0 : 1))) : (e < 11 ? (e < 9 ? (e < 8 ? 2 : 2) : (e < 10 ? 3 : 4)) : (e < 13 ? (e < 12 ? 4 : 5) : (e < 14 ? 6 : 7))));
}
int me15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 16384 : (e < 2 ? 26881 : 22051)) : (e < 5 ? (e < 4 ? 18089 : 29679) : (e < 6 ? 24347 : 19972))) : (e < 11 ? (e < 9 ? (e < 8 ? 16384 : 26881) : (e < 10 ? 22051 : 18089)) : (e < 13 ? (e < 12 ? 29679 : 24347) : (e < 14 ? 19972 : 16384))));
}
void main() {
	ivec2 f = ivec2(gl_FragCoord.xy);
	uvec2 rw = texelFetch(u_ref, f, 0).xy;
	ivec4 rl = ivec4((uvec4(rw.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	ivec4 rh = ivec4((uvec4(rw.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	ivec4 pix;
	ivec4 pix2;
	int y;
	int bi;
	ivec2 ct;
	bool vp = false;
	if (f.y < 480) {
		ct = ivec2(f.x, f.y >> 3);
		bi = ct.y * 106 + ct.x;
		y = f.y & 7;
	} else {
		vp = f.y >= 600;
		int cy = (f.y - (vp ? 600 : 480)) * 2 + (f.x >= 53 ? 1 : 0);
		int ar = (cy >> 3) * 53 + f.x % 53;
		ct = ivec2(ar % 106, 60 + ar / 106);
		bi = 6360 + ar;
		y = cy & 7;
	}
	uvec4 c = texelFetch(u_code, ct, 0);
	int yy = y < 4 ? y : 7 - y;
	int sg = y < 4 ? 1 : -1;
	int h0 = int(yy == 0), h1 = int(yy == 1), h2 = int(yy == 2), h3 = int(yy == 3);
	int cy0 = 1448 * h0 + 1448 * h1 + 1448 * h2 + 1448 * h3;
	int cy1 = sg * (2009 * h0 + 1703 * h1 + 1138 * h2 + 400 * h3);
	int cy2 = 1892 * h0 + 784 * h1 + -784 * h2 + -1892 * h3;
	int cy3 = sg * (1703 * h0 + -400 * h1 + -2009 * h2 + -1138 * h3);
	int cy4 = 1448 * h0 + -1448 * h1 + -1448 * h2 + 1448 * h3;
	int cy5 = sg * (1138 * h0 + -2009 * h1 + 400 * h2 + 1703 * h3);
	int cy6 = 784 * h0 + -1892 * h1 + 1892 * h2 + -784 * h3;
	int cy7 = sg * (400 * h0 + -1138 * h1 + 1703 * h2 + -2009 * h3);
	if (f.y < 480) {
		uint w0 = c.x;
		uint w1 = c.y;
		uint w2 = c.z;
		uint w3 = c.w;
		int t0 = 0, t1 = 0, t2 = 0, t3 = 0, t4 = 0, t5 = 0, t6 = 0, t7 = 0;
		bool inter = (w0 & 1u) != 0u;
		if (!inter) {
			int pe = pe16(int(((w0 >> 1u) & 15u)));
			uint me = uint(me16(int(((w0 >> 1u) & 15u))));
			uint sh18 = uint(18 - pe);
			uint rn18 = 1u << (sh18 - 1u);
			uint sh19 = uint(19 - pe);
			uint rn19 = 1u << (sh19 - 1u);
			t1 += (((int(((w0 >> 14u) & 63u)) * 2 + (-64)) * int((18577u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t0 += (((int(((w0 >> 20u) & 63u)) * 2 + (-64)) * int((18584u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t0 += (((int(((w0 >> 26u) & 31u)) * 2 + (-32)) * int((17787u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t1 += (((int((((w0 >> 31u) | (w1 << 1u)) & 31u)) * 2 + (-32)) * int((30819u * me + rn19) >> sh19) + 64) >> 7) * cy1;
			t2 += (((int(((w1 >> 4u) & 31u)) * 2 + (-32)) * int((16625u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t3 += (((int(((w1 >> 9u) & 15u)) * 2 + (-16)) * int((17056u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t2 += (((int(((w1 >> 13u) & 15u)) * 2 + (-16)) * int((16401u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t1 += (((int(((w1 >> 17u) & 15u)) * 2 + (-16)) * int((17941u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t0 += (((int(((w1 >> 21u) & 15u)) * 2 + (-16)) * int((19650u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t0 += (((int(((w1 >> 25u) & 15u)) * 2 + (-16)) * int((28250u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t1 += (((int((((w1 >> 29u) | (w2 << 3u)) & 15u)) * 2 + (-16)) * int((26040u * me + rn19) >> sh19) + 64) >> 7) * cy3;
			t2 += (((int(((w2 >> 1u) & 7u)) * 2 + (-8)) * int((20211u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t3 += (((int(((w2 >> 4u) & 7u)) * 2 + (-8)) * int((17578u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t4 += (((int(((w2 >> 7u) & 7u)) * 2 + (-8)) * int((19326u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t5 += (((int(((w2 >> 10u) & 7u)) * 2 + (-8)) * int((26919u * me + rn19) >> sh19) + 64) >> 7) * cy0;
			t4 += (((int(((w2 >> 13u) & 7u)) * 2 + (-8)) * int((25019u * me + rn19) >> sh19) + 64) >> 7) * cy1;
			t3 += (((int(((w2 >> 16u) & 7u)) * 2 + (-8)) * int((28740u * me + rn19) >> sh19) + 64) >> 7) * cy2;
			t2 += (((int(((w2 >> 19u) & 7u)) * 2 + (-8)) * int((31003u * me + rn19) >> sh19) + 64) >> 7) * cy3;
			t1 += (((int(((w2 >> 22u) & 7u)) * 2 + (-8)) * int((30710u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t0 += (((int(((w2 >> 25u) & 7u)) * 2 + (-8)) * int((31277u * me + rn19) >> sh19) + 64) >> 7) * cy5;
			t0 += (((int(((w2 >> 28u) & 3u)) * 2 + (-3)) * int((16497u * me + rn18) >> sh18) + 64) >> 7) * cy6;
			t1 += (((int(((w2 >> 30u) & 3u)) * 2 + (-3)) * int((16728u * me + rn18) >> sh18) + 64) >> 7) * cy5;
			t2 += (((int(((w3 >> 0u) & 7u)) * 2 + (-8)) * int((23518u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t3 += (((int(((w3 >> 3u) & 3u)) * 2 + (-3)) * int((17053u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t4 += (((int(((w3 >> 5u) & 3u)) * 2 + (-3)) * int((31112u * me + rn19) >> sh19) + 64) >> 7) * cy2;
			t5 += (((int(((w3 >> 7u) & 3u)) * 2 + (-3)) * int((26341u * me + rn19) >> sh19) + 64) >> 7) * cy1;
			t6 += (((int(((w3 >> 9u) & 3u)) * 2 + (-3)) * int((29584u * me + rn19) >> sh19) + 64) >> 7) * cy0;
			t7 += (((int(((w3 >> 11u) & 3u)) * 2 + (-3)) * int((23024u * me + rn19) >> sh19) + 64) >> 7) * cy0;
			t6 += (((int(((w3 >> 13u) & 1u)) * 2 + (-1)) * int((24597u * me + rn19) >> sh19) + 64) >> 7) * cy1;
			t5 += (((int(((w3 >> 14u) & 3u)) * 2 + (-3)) * int((22386u * me + rn19) >> sh19) + 64) >> 7) * cy2;
			t4 += (((int(((w3 >> 16u) & 3u)) * 2 + (-3)) * int((26048u * me + rn19) >> sh19) + 64) >> 7) * cy3;
			t3 += (((int(((w3 >> 18u) & 3u)) * 2 + (-3)) * int((27337u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t2 += (((int(((w3 >> 20u) & 3u)) * 2 + (-3)) * int((26284u * me + rn19) >> sh19) + 64) >> 7) * cy5;
			t1 += (((int(((w3 >> 22u) & 3u)) * 2 + (-3)) * int((24398u * me + rn19) >> sh19) + 64) >> 7) * cy6;
			t0 += (((int(((w3 >> 24u) & 3u)) * 2 + (-3)) * int((22707u * me + rn19) >> sh19) + 64) >> 7) * cy7;
			t2 += (((int(((w3 >> 26u) & 1u)) * 2 + (-1)) * int((25443u * me + rn19) >> sh19) + 64) >> 7) * cy6;
			t3 += (((int(((w3 >> 27u) & 1u)) * 2 + (-1)) * int((27825u * me + rn19) >> sh19) + 64) >> 7) * cy5;
			t4 += (((int(((w3 >> 28u) & 3u)) * 2 + (-3)) * int((21756u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t5 += (((int(((w3 >> 30u) & 1u)) * 2 + (-1)) * int((25245u * me + rn19) >> sh19) + 64) >> 7) * cy3;
			t4 += (((int(((w3 >> 31u) & 1u)) * 2 + (-1)) * int((23042u * me + rn19) >> sh19) + 64) >> 7) * cy5;
			t0 += (128 * int(((w0 >> 5u) & 511u)) + 64) * cy0;
		} else {
			int ef = int(((w0 >> 1u) & 15u));
			if (ef != 0) {
				int pe = pe15(ef - 1);
				uint me = uint(me15(ef - 1));
				uint sh17 = uint(17 - pe);
				uint rn17 = 1u << (sh17 - 1u);
				uint sh18 = uint(18 - pe);
				uint rn18 = 1u << (sh18 - 1u);
				uint sh19 = uint(19 - pe);
				uint rn19 = 1u << (sh19 - 1u);
				t0 += (((int(((w0 >> 5u) & 31u)) * 2 + (-32)) * int((18534u * me + rn17) >> sh17) + 64) >> 7) * cy0;
				t1 += (((int(((w0 >> 10u) & 15u)) * 2 + (-16)) * int((29709u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t0 += (((int(((w0 >> 14u) & 15u)) * 2 + (-16)) * int((26181u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t0 += (((int(((w0 >> 18u) & 7u)) * 2 + (-8)) * int((28086u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t1 += (((int(((w0 >> 21u) & 7u)) * 2 + (-8)) * int((25727u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t2 += (((int(((w0 >> 24u) & 7u)) * 2 + (-8)) * int((28757u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t3 += (((int(((w0 >> 27u) & 7u)) * 2 + (-8)) * int((21414u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t2 += (((int((((w0 >> 30u) | (w1 << 2u)) & 7u)) * 2 + (-8)) * int((19696u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t1 += (((int(((w1 >> 1u) & 7u)) * 2 + (-8)) * int((20703u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t0 += (((int(((w1 >> 4u) & 7u)) * 2 + (-8)) * int((22284u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t0 += (((int(((w1 >> 7u) & 3u)) * 2 + (-3)) * int((25067u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t1 += (((int(((w1 >> 9u) & 3u)) * 2 + (-3)) * int((23583u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t2 += (((int(((w1 >> 11u) & 7u)) * 2 + (-8)) * int((18223u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t3 += (((int(((w1 >> 14u) & 3u)) * 2 + (-3)) * int((24807u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t4 += (((int(((w1 >> 16u) & 7u)) * 2 + (-8)) * int((18351u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t5 += (((int(((w1 >> 19u) & 3u)) * 2 + (-3)) * int((20582u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t4 += (((int(((w1 >> 21u) & 3u)) * 2 + (-3)) * int((19198u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t3 += (((int(((w1 >> 23u) & 3u)) * 2 + (-3)) * int((20741u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t2 += (((int(((w1 >> 25u) & 3u)) * 2 + (-3)) * int((21459u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t1 += (((int(((w1 >> 27u) & 3u)) * 2 + (-3)) * int((21244u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t0 += (((int(((w1 >> 29u) & 3u)) * 2 + (-3)) * int((21714u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t0 += (((int((((w1 >> 31u) | (w2 << 1u)) & 3u)) * 2 + (-3)) * int((22372u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t1 += (((int(((w2 >> 1u) & 3u)) * 2 + (-3)) * int((22173u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t2 += (((int(((w2 >> 3u) & 3u)) * 2 + (-3)) * int((16740u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t3 += (((int(((w2 >> 5u) & 3u)) * 2 + (-3)) * int((22312u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t4 += (((int(((w2 >> 7u) & 3u)) * 2 + (-3)) * int((21134u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t5 += (((int(((w2 >> 9u) & 3u)) * 2 + (-3)) * int((19002u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t6 += (((int(((w2 >> 11u) & 3u)) * 2 + (-3)) * int((21242u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t7 += (((int(((w2 >> 13u) & 3u)) * 2 + (-3)) * int((17158u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t6 += (((int(((w2 >> 15u) & 3u)) * 2 + (-3)) * int((18877u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t5 += (((int(((w2 >> 17u) & 3u)) * 2 + (-3)) * int((32350u * me + rn19) >> sh19) + 64) >> 7) * cy2;
				t4 += (((int(((w2 >> 19u) & 3u)) * 2 + (-3)) * int((17860u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t3 += (((int(((w2 >> 21u) & 3u)) * 2 + (-3)) * int((18069u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t2 += (((int(((w2 >> 23u) & 3u)) * 2 + (-3)) * int((17241u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t1 += (((int(((w2 >> 25u) & 3u)) * 2 + (-3)) * int((16718u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t0 += (((int(((w2 >> 27u) & 3u)) * 2 + (-3)) * int((31598u * me + rn19) >> sh19) + 64) >> 7) * cy7;
				t1 += (((int(((w2 >> 29u) & 3u)) * 2 + (-3)) * int((16586u * me + rn18) >> sh18) + 64) >> 7) * cy7;
				t2 += (((int((((w2 >> 31u) | (w3 << 1u)) & 3u)) * 2 + (-3)) * int((18403u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t3 += (((int(((w3 >> 1u) & 3u)) * 2 + (-3)) * int((19948u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t4 += (((int(((w3 >> 3u) & 1u)) * 2 + (-1)) * int((19665u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t5 += (((int(((w3 >> 4u) & 3u)) * 2 + (-3)) * int((18911u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t6 += (((int(((w3 >> 6u) & 3u)) * 2 + (-3)) * int((19866u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t7 += (((int(((w3 >> 8u) & 3u)) * 2 + (-3)) * int((16472u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t7 += (((int(((w3 >> 10u) & 1u)) * 2 + (-1)) * int((18716u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t6 += (((int(((w3 >> 11u) & 3u)) * 2 + (-3)) * int((17535u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t5 += (((int(((w3 >> 13u) & 3u)) * 2 + (-3)) * int((20383u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t4 += (((int(((w3 >> 15u) & 3u)) * 2 + (-3)) * int((16801u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t3 += (((int(((w3 >> 17u) & 3u)) * 2 + (-3)) * int((19203u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t2 += (((int(((w3 >> 19u) & 3u)) * 2 + (-3)) * int((17032u * me + rn18) >> sh18) + 64) >> 7) * cy7;
				t3 += (((int(((w3 >> 21u) & 1u)) * 2 + (-1)) * int((18821u * me + rn18) >> sh18) + 64) >> 7) * cy7;
				t4 += (((int(((w3 >> 22u) & 3u)) * 2 + (-3)) * int((16592u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t5 += (((int(((w3 >> 24u) & 3u)) * 2 + (-3)) * int((17175u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t6 += (((int(((w3 >> 26u) & 3u)) * 2 + (-3)) * int((31380u * me + rn19) >> sh19) + 64) >> 7) * cy4;
				t7 += (((int(((w3 >> 28u) & 1u)) * 2 + (-1)) * int((17090u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t6 += (((int(((w3 >> 29u) & 1u)) * 2 + (-1)) * int((18091u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t5 += (((int(((w3 >> 30u) & 1u)) * 2 + (-1)) * int((18420u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t4 += (((int(((w3 >> 31u) & 1u)) * 2 + (-1)) * int((16989u * me + rn18) >> sh18) + 64) >> 7) * cy7;
			}
		}
		int q0 = clamp((t0 + 2048) >> 12, -65536, 65535);
		int q1 = clamp((t1 + 2048) >> 12, -65536, 65535);
		int q2 = clamp((t2 + 2048) >> 12, -65536, 65535);
		int q3 = clamp((t3 + 2048) >> 12, -65536, 65535);
		int q4 = clamp((t4 + 2048) >> 12, -65536, 65535);
		int q5 = clamp((t5 + 2048) >> 12, -65536, 65535);
		int q6 = clamp((t6 + 2048) >> 12, -65536, 65535);
		int q7 = clamp((t7 + 2048) >> 12, -65536, 65535);
		int ev0 = q0 * 2896 + q2 * 3784 + q4 * 2896 + q6 * 1567;
		int od0 = q1 * 4017 + q3 * 3406 + q5 * 2276 + q7 * 799;
		int ev1 = q0 * 2896 + q2 * 1567 + q4 * -2896 + q6 * -3784;
		int od1 = q1 * 3406 + q3 * -799 + q5 * -4017 + q7 * -2276;
		int ev2 = q0 * 2896 + q2 * -1567 + q4 * -2896 + q6 * 3784;
		int od2 = q1 * 2276 + q3 * -4017 + q5 * 799 + q7 * 3406;
		int ev3 = q0 * 2896 + q2 * -3784 + q4 * 2896 + q6 * -1567;
		int od3 = q1 * 799 + q3 * -2276 + q5 * 3406 + q7 * -4017;
		ivec4 vl = (ivec4(ev0 + od0, ev1 + od1, ev2 + od2, ev3 + od3) + 131072) >> 18;
		ivec4 vh = (ivec4(ev3 - od3, ev2 - od2, ev1 - od1, ev0 - od0) + 131072) >> 18;
		pix = clamp(vl + (inter ? rl : ivec4(0)), 0, 255);
		pix2 = clamp(vh + (inter ? rh : ivec4(0)), 0, 255);
	} else {
		uint w0 = vp ? c.z : c.x;
		uint w1 = vp ? c.w : c.y;
		int t0 = 0, t1 = 0, t2 = 0, t3 = 0, t4 = 0, t5 = 0, t6 = 0, t7 = 0;
		bool inter = (w0 & 1u) != 0u;
		if (!inter) {
			int pe = pe16(int(((w0 >> 1u) & 15u)));
			uint me = uint(me16(int(((w0 >> 1u) & 15u))));
			uint sh17 = uint(17 - pe);
			uint rn17 = 1u << (sh17 - 1u);
			uint sh18 = uint(18 - pe);
			uint rn18 = 1u << (sh18 - 1u);
			t1 += (((int(((w0 >> 13u) & 15u)) * 2 + (-16)) * int((19319u * me + rn17) >> sh17) + 64) >> 7) * cy0;
			t0 += (((int(((w0 >> 17u) & 15u)) * 2 + (-16)) * int((19796u * me + rn17) >> sh17) + 64) >> 7) * cy1;
			t0 += (((int(((w0 >> 21u) & 7u)) * 2 + (-8)) * int((17441u * me + rn17) >> sh17) + 64) >> 7) * cy2;
			t1 += (((int(((w0 >> 24u) & 7u)) * 2 + (-8)) * int((31894u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t2 += (((int(((w0 >> 27u) & 7u)) * 2 + (-8)) * int((17535u * me + rn17) >> sh17) + 64) >> 7) * cy0;
			t3 += (((int((((w0 >> 30u) | (w1 << 2u)) & 7u)) * 2 + (-8)) * int((22884u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t2 += (((int(((w1 >> 1u) & 7u)) * 2 + (-8)) * int((21033u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t1 += (((int(((w1 >> 4u) & 7u)) * 2 + (-8)) * int((21311u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t0 += (((int(((w1 >> 7u) & 7u)) * 2 + (-8)) * int((23049u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t0 += (((int(((w1 >> 10u) & 3u)) * 2 + (-3)) * int((26677u * me + rn18) >> sh18) + 64) >> 7) * cy4;
			t1 += (((int(((w1 >> 12u) & 3u)) * 2 + (-3)) * int((22921u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t2 += (((int(((w1 >> 14u) & 3u)) * 2 + (-3)) * int((23295u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t3 += (((int(((w1 >> 16u) & 3u)) * 2 + (-3)) * int((22498u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t4 += (((int(((w1 >> 18u) & 3u)) * 2 + (-3)) * int((27038u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t5 += (((int(((w1 >> 20u) & 3u)) * 2 + (-3)) * int((20057u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t4 += (((int(((w1 >> 22u) & 1u)) * 2 + (-1)) * int((23858u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t3 += (((int(((w1 >> 23u) & 1u)) * 2 + (-1)) * int((23607u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t2 += (((int(((w1 >> 24u) & 1u)) * 2 + (-1)) * int((23647u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t1 += (((int(((w1 >> 25u) & 1u)) * 2 + (-1)) * int((24624u * me + rn18) >> sh18) + 64) >> 7) * cy4;
			t0 += (((int(((w1 >> 26u) & 3u)) * 2 + (-3)) * int((20010u * me + rn18) >> sh18) + 64) >> 7) * cy5;
			t0 += (((int(((w1 >> 28u) & 1u)) * 2 + (-1)) * int((20935u * me + rn18) >> sh18) + 64) >> 7) * cy6;
			t2 += (((int(((w1 >> 29u) & 1u)) * 2 + (-1)) * int((19956u * me + rn18) >> sh18) + 64) >> 7) * cy4;
			t3 += (((int(((w1 >> 30u) & 1u)) * 2 + (-1)) * int((19880u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t6 += (((int(((w1 >> 31u) & 1u)) * 2 + (-1)) * int((21244u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t0 += (256 * int(((w0 >> 5u) & 255u)) + -32640) * cy0;
		} else {
			int ef = int(((w0 >> 1u) & 15u));
			if (ef != 0) {
				int pe = pe15(ef - 1);
				uint me = uint(me15(ef - 1));
				uint sh17 = uint(17 - pe);
				uint rn17 = 1u << (sh17 - 1u);
				uint sh18 = uint(18 - pe);
				uint rn18 = 1u << (sh18 - 1u);
				t0 += (((int(((w0 >> 5u) & 31u)) * 2 + (-32)) * int((32733u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t1 += (((int(((w0 >> 10u) & 15u)) * 2 + (-16)) * int((25047u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t0 += (((int(((w0 >> 14u) & 7u)) * 2 + (-8)) * int((16844u * me + rn17) >> sh17) + 64) >> 7) * cy1;
				t0 += (((int(((w0 >> 17u) & 7u)) * 2 + (-8)) * int((21785u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t1 += (((int(((w0 >> 20u) & 7u)) * 2 + (-8)) * int((21800u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t2 += (((int(((w0 >> 23u) & 7u)) * 2 + (-8)) * int((25602u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t3 += (((int(((w0 >> 26u) & 3u)) * 2 + (-3)) * int((26348u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t2 += (((int(((w0 >> 28u) & 3u)) * 2 + (-3)) * int((22497u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t1 += (((int(((w0 >> 30u) & 3u)) * 2 + (-3)) * int((21765u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t0 += (((int(((w1 >> 0u) & 3u)) * 2 + (-3)) * int((21518u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t0 += (((int(((w1 >> 2u) & 3u)) * 2 + (-3)) * int((19839u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t1 += (((int(((w1 >> 4u) & 1u)) * 2 + (-1)) * int((22886u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t2 += (((int(((w1 >> 5u) & 1u)) * 2 + (-1)) * int((24093u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t3 += (((int(((w1 >> 6u) & 1u)) * 2 + (-1)) * int((24573u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t4 += (((int(((w1 >> 7u) & 3u)) * 2 + (-3)) * int((24596u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t5 += (((int(((w1 >> 9u) & 1u)) * 2 + (-1)) * int((25115u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t4 += (((int(((w1 >> 10u) & 3u)) * 2 + (-3)) * int((19792u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t3 += (((int(((w1 >> 12u) & 1u)) * 2 + (-1)) * int((24407u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t2 += (((int(((w1 >> 13u) & 1u)) * 2 + (-1)) * int((23497u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t1 += (((int(((w1 >> 14u) & 1u)) * 2 + (-1)) * int((24235u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t0 += (((int(((w1 >> 15u) & 1u)) * 2 + (-1)) * int((20127u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t0 += (((int(((w1 >> 16u) & 1u)) * 2 + (-1)) * int((21268u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t1 += (((int(((w1 >> 17u) & 1u)) * 2 + (-1)) * int((24116u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t2 += (((int(((w1 >> 18u) & 1u)) * 2 + (-1)) * int((20168u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t3 += (((int(((w1 >> 19u) & 1u)) * 2 + (-1)) * int((20394u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t4 += (((int(((w1 >> 20u) & 1u)) * 2 + (-1)) * int((21310u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t5 += (((int(((w1 >> 21u) & 3u)) * 2 + (-3)) * int((19404u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t6 += (((int(((w1 >> 23u) & 1u)) * 2 + (-1)) * int((25032u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t7 += (((int(((w1 >> 24u) & 1u)) * 2 + (-1)) * int((23842u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t6 += (((int(((w1 >> 25u) & 1u)) * 2 + (-1)) * int((21179u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t5 += (((int(((w1 >> 26u) & 1u)) * 2 + (-1)) * int((21725u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t4 += (((int(((w1 >> 27u) & 1u)) * 2 + (-1)) * int((21982u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t3 += (((int(((w1 >> 28u) & 1u)) * 2 + (-1)) * int((21587u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t2 += (((int(((w1 >> 29u) & 1u)) * 2 + (-1)) * int((20857u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t1 += (((int(((w1 >> 30u) & 1u)) * 2 + (-1)) * int((20252u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t0 += (((int(((w1 >> 31u) & 1u)) * 2 + (-1)) * int((21136u * me + rn18) >> sh18) + 64) >> 7) * cy7;
			}
		}
		int q0 = clamp((t0 + 2048) >> 12, -65536, 65535);
		int q1 = clamp((t1 + 2048) >> 12, -65536, 65535);
		int q2 = clamp((t2 + 2048) >> 12, -65536, 65535);
		int q3 = clamp((t3 + 2048) >> 12, -65536, 65535);
		int q4 = clamp((t4 + 2048) >> 12, -65536, 65535);
		int q5 = clamp((t5 + 2048) >> 12, -65536, 65535);
		int q6 = clamp((t6 + 2048) >> 12, -65536, 65535);
		int q7 = clamp((t7 + 2048) >> 12, -65536, 65535);
		int ev0 = q0 * 2896 + q2 * 3784 + q4 * 2896 + q6 * 1567;
		int od0 = q1 * 4017 + q3 * 3406 + q5 * 2276 + q7 * 799;
		int ev1 = q0 * 2896 + q2 * 1567 + q4 * -2896 + q6 * -3784;
		int od1 = q1 * 3406 + q3 * -799 + q5 * -4017 + q7 * -2276;
		int ev2 = q0 * 2896 + q2 * -1567 + q4 * -2896 + q6 * 3784;
		int od2 = q1 * 2276 + q3 * -4017 + q5 * 799 + q7 * 3406;
		int ev3 = q0 * 2896 + q2 * -3784 + q4 * 2896 + q6 * -1567;
		int od3 = q1 * 799 + q3 * -2276 + q5 * 3406 + q7 * -4017;
		ivec4 vl = (ivec4(ev0 + od0, ev1 + od1, ev2 + od2, ev3 + od3) + 131072) >> 18;
		ivec4 vh = (ivec4(ev3 - od3, ev2 - od2, ev1 - od1, ev0 - od0) + 131072) >> 18;
		pix = clamp(vl + (inter ? rl : ivec4(128)), 0, 255);
		pix2 = clamp(vh + (inter ? rh : ivec4(128)), 0, 255);
	}
	uvec4 a = uvec4(pix);
	uvec4 b = uvec4(pix2);
	o = uvec4(a.x | (a.y << 8u) | (a.z << 16u) | (a.w << 24u), b.x | (b.y << 8u) | (b.z << 16u) | (b.w << 24u), 0u, 0u);
}
`,
	},
	p128_1080: {
		packY: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_raw;
uniform usampler2D u_ref;
uniform usampler2D u_dup;
uniform int u_start;
uniform int u_inter;
uniform uint u_seq;
uniform int u_trials;
uniform int u_plane;
uniform int u_planes;
out uvec4 o;
float sc16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 0.125 : 0.198425131) : (e < 3 ? 0.314980262 : 0.5)) : (e < 6 ? (e < 5 ? 0.793700526 : 1.25992105) : (e < 7 ? 2.0 : 3.1748021))) : (e < 12 ? (e < 10 ? (e < 9 ? 5.0396842 : 8.0) : (e < 11 ? 12.6992084 : 20.1587368)) : (e < 14 ? (e < 13 ? 32.0 : 50.7968337) : (e < 15 ? 80.6349472 : 128.0))));
}
float isc16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 8.0 : 5.0396842) : (e < 3 ? 3.1748021 : 2.0)) : (e < 6 ? (e < 5 ? 1.25992105 : 0.793700526) : (e < 7 ? 0.5 : 0.314980262))) : (e < 12 ? (e < 10 ? (e < 9 ? 0.198425131 : 0.125) : (e < 11 ? 0.0787450656 : 0.0496062829)) : (e < 14 ? (e < 13 ? 0.03125 : 0.0196862664) : (e < 15 ? 0.0124015707 : 0.0078125))));
}
float sc15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 0.125 : (e < 2 ? 0.205083839 : 0.336475048)) : (e < 5 ? (e < 4 ? 0.552044757 : 0.905723664) : (e < 6 ? 1.48599429 : 2.43802731))) : (e < 11 ? (e < 9 ? (e < 8 ? 4.0 : 6.56268285) : (e < 10 ? 10.7672015 : 17.6654322)) : (e < 13 ? (e < 12 ? 28.9831573 : 47.5518173) : (e < 14 ? 78.0168739 : 128.0))));
}
float isc15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 8.0 : (e < 2 ? 4.87605462 : 2.97198858)) : (e < 5 ? (e < 4 ? 1.81144733 : 1.10408951) : (e < 6 ? 0.672950096 : 0.410167678))) : (e < 11 ? (e < 9 ? (e < 8 ? 0.25 : 0.152376707) : (e < 10 ? 0.0928746431 : 0.056607729)) : (e < 13 ? (e < 12 ? 0.0345027973 : 0.0210296905) : (e < 14 ? 0.0128177399 : 0.0078125))));
}
void main() {
	ivec2 b = ivec2(gl_FragCoord.xy);
	uvec2 ct0w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 0), 0).xy;
	vec4 ct00 = vec4((uvec4(ct0w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct01 = vec4((uvec4(ct0w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct1w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 1), 0).xy;
	vec4 ct10 = vec4((uvec4(ct1w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct11 = vec4((uvec4(ct1w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct2w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 2), 0).xy;
	vec4 ct20 = vec4((uvec4(ct2w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct21 = vec4((uvec4(ct2w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct3w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 3), 0).xy;
	vec4 ct30 = vec4((uvec4(ct3w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct31 = vec4((uvec4(ct3w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct4w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 4), 0).xy;
	vec4 ct40 = vec4((uvec4(ct4w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct41 = vec4((uvec4(ct4w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct5w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 5), 0).xy;
	vec4 ct50 = vec4((uvec4(ct5w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct51 = vec4((uvec4(ct5w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct6w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 6), 0).xy;
	vec4 ct60 = vec4((uvec4(ct6w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct61 = vec4((uvec4(ct6w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	uvec2 ct7w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 7), 0).xy;
	vec4 ct70 = vec4((uvec4(ct7w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 ct71 = vec4((uvec4(ct7w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	vec4 xi00 = ct00 - 0.0;
	vec4 xi01 = ct01 - 0.0;
	vec4 xi10 = ct10 - 0.0;
	vec4 xi11 = ct11 - 0.0;
	vec4 xi20 = ct20 - 0.0;
	vec4 xi21 = ct21 - 0.0;
	vec4 xi30 = ct30 - 0.0;
	vec4 xi31 = ct31 - 0.0;
	vec4 xi40 = ct40 - 0.0;
	vec4 xi41 = ct41 - 0.0;
	vec4 xi50 = ct50 - 0.0;
	vec4 xi51 = ct51 - 0.0;
	vec4 xi60 = ct60 - 0.0;
	vec4 xi61 = ct61 - 0.0;
	vec4 xi70 = ct70 - 0.0;
	vec4 xi71 = ct71 - 0.0;
	uint wi0 = 0u;
	uint wi1 = 0u;
	uint wi2 = 0u;
	uint wi3 = 0u;
	float ierr;
	uint wih;
	{
		vec4 Xe0 = xi00 + xi01.wzyx;
		vec4 Xd0 = xi00 - xi01.wzyx;
		vec4 Xt0a = vec4(dot(Xe0, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd0, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe0, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd0, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt0b = vec4(dot(Xe0, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd0, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe0, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd0, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe1 = xi10 + xi11.wzyx;
		vec4 Xd1 = xi10 - xi11.wzyx;
		vec4 Xt1a = vec4(dot(Xe1, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd1, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe1, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd1, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt1b = vec4(dot(Xe1, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd1, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe1, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd1, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe2 = xi20 + xi21.wzyx;
		vec4 Xd2 = xi20 - xi21.wzyx;
		vec4 Xt2a = vec4(dot(Xe2, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd2, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe2, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd2, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt2b = vec4(dot(Xe2, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd2, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe2, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd2, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe3 = xi30 + xi31.wzyx;
		vec4 Xd3 = xi30 - xi31.wzyx;
		vec4 Xt3a = vec4(dot(Xe3, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd3, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe3, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd3, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt3b = vec4(dot(Xe3, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd3, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe3, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd3, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe4 = xi40 + xi41.wzyx;
		vec4 Xd4 = xi40 - xi41.wzyx;
		vec4 Xt4a = vec4(dot(Xe4, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd4, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe4, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd4, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt4b = vec4(dot(Xe4, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd4, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe4, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd4, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe5 = xi50 + xi51.wzyx;
		vec4 Xd5 = xi50 - xi51.wzyx;
		vec4 Xt5a = vec4(dot(Xe5, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd5, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe5, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd5, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt5b = vec4(dot(Xe5, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd5, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe5, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd5, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe6 = xi60 + xi61.wzyx;
		vec4 Xd6 = xi60 - xi61.wzyx;
		vec4 Xt6a = vec4(dot(Xe6, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd6, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe6, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd6, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt6b = vec4(dot(Xe6, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd6, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe6, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd6, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 Xe7 = xi70 + xi71.wzyx;
		vec4 Xd7 = xi70 - xi71.wzyx;
		vec4 Xt7a = vec4(dot(Xe7, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd7, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe7, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd7, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
		vec4 Xt7b = vec4(dot(Xe7, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd7, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe7, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd7, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
		vec4 XE0a = Xt0a + Xt7a;
		vec4 XO0a = Xt0a - Xt7a;
		vec4 XE1a = Xt1a + Xt6a;
		vec4 XO1a = Xt1a - Xt6a;
		vec4 XE2a = Xt2a + Xt5a;
		vec4 XO2a = Xt2a - Xt5a;
		vec4 XE3a = Xt3a + Xt4a;
		vec4 XO3a = Xt3a - Xt4a;
		vec4 XE0b = Xt0b + Xt7b;
		vec4 XO0b = Xt0b - Xt7b;
		vec4 XE1b = Xt1b + Xt6b;
		vec4 XO1b = Xt1b - Xt6b;
		vec4 XE2b = Xt2b + Xt5b;
		vec4 XO2b = Xt2b - Xt5b;
		vec4 XE3b = Xt3b + Xt4b;
		vec4 XO3b = Xt3b - Xt4b;
		vec4 XA0 = 0.353553391 * XE0a + 0.353553391 * XE1a + 0.353553391 * XE2a + 0.353553391 * XE3a;
		vec4 XB0 = 0.353553391 * XE0b + 0.353553391 * XE1b + 0.353553391 * XE2b + 0.353553391 * XE3b;
		vec4 XA1 = 0.49039264 * XO0a + 0.415734806 * XO1a + 0.277785117 * XO2a + 0.097545161 * XO3a;
		vec4 XB1 = 0.49039264 * XO0b + 0.415734806 * XO1b + 0.277785117 * XO2b + 0.097545161 * XO3b;
		vec4 XA2 = 0.461939766 * XE0a + 0.191341716 * XE1a + -0.191341716 * XE2a + -0.461939766 * XE3a;
		vec4 XB2 = 0.461939766 * XE0b + 0.191341716 * XE1b + -0.191341716 * XE2b + -0.461939766 * XE3b;
		vec4 XA3 = 0.415734806 * XO0a + -0.097545161 * XO1a + -0.49039264 * XO2a + -0.277785117 * XO3a;
		vec4 XB3 = 0.415734806 * XO0b + -0.097545161 * XO1b + -0.49039264 * XO2b + -0.277785117 * XO3b;
		vec4 XA4 = 0.353553391 * XE0a + -0.353553391 * XE1a + -0.353553391 * XE2a + 0.353553391 * XE3a;
		vec4 XB4 = 0.353553391 * XE0b + -0.353553391 * XE1b + -0.353553391 * XE2b + 0.353553391 * XE3b;
		vec4 XA5 = 0.277785117 * XO0a + -0.49039264 * XO1a + 0.097545161 * XO2a + 0.415734806 * XO3a;
		vec4 XB5 = 0.277785117 * XO0b + -0.49039264 * XO1b + 0.097545161 * XO2b + 0.415734806 * XO3b;
		vec4 XA6 = 0.191341716 * XE0a + -0.461939766 * XE1a + 0.461939766 * XE2a + -0.191341716 * XE3a;
		vec4 XB6 = 0.191341716 * XE0b + -0.461939766 * XE1b + 0.461939766 * XE2b + -0.191341716 * XE3b;
		vec4 XA7 = 0.097545161 * XO0a + -0.277785117 * XO1a + 0.415734806 * XO2a + -0.49039264 * XO3a;
		vec4 XB7 = 0.097545161 * XO0b + -0.277785117 * XO1b + 0.415734806 * XO2b + -0.49039264 * XO3b;
		float XDC = dot(xi00 + xi01 + xi10 + xi11 + xi20 + xi21 + xi30 + xi31 + xi40 + xi41 + xi50 + xi51 + xi60 + xi61 + xi70 + xi71, vec4(0.125));
		float dq = clamp(floor((XDC - 0.0) * 0.25), 0.0, 511.0);
		float dr = (dq + 0.5) * 4.0 + 0.0 - XDC;
		float nk_i = dot(vec4(XB1.w, XB2.z, XB2.w, XB3.z), vec4(XB1.w, XB2.z, XB2.w, XB3.z)) + dot(vec4(XB3.w, XB4.y, XB4.z, XB4.w), vec4(XB3.w, XB4.y, XB4.z, XB4.w)) + dot(vec4(XB5.y, XB5.z, XB5.w, XA6.w), vec4(XB5.y, XB5.z, XB5.w, XA6.w)) + dot(vec4(XB6.x, XB6.y, XB6.z, XB6.w), vec4(XB6.x, XB6.y, XB6.z, XB6.w)) + dot(vec4(XA7.y, XA7.z, XA7.w, XB7.x), vec4(XA7.y, XA7.z, XA7.w, XB7.x)) + dot(vec4(XB7.y, XB7.z, XB7.w, 0.0), vec4(XB7.y, XB7.z, XB7.w, 0.0));
		vec4 gi0 = vec4(XA0.y, XA1.x, XA2.x, XA1.y);
		vec4 gi1 = vec4(XA0.z, XA0.w, XA1.z, XA2.y);
		vec4 gi2 = vec4(XA3.x, XA4.x, XA3.y, XA2.z);
		vec4 gi3 = vec4(XA1.w, XB0.x, XB0.y, XB1.x);
		vec4 gi4 = vec4(XA2.w, XA3.z, XA4.y, XA5.x);
		vec4 gi5 = vec4(XA4.z, 0.0, 0.0, 0.0);
		vec4 gi6 = vec4(XA6.x, XA5.y, XA3.w, XB2.x);
		vec4 gi7 = vec4(XB1.y, XB0.z, XB0.w, XB1.z);
		vec4 gi8 = vec4(XB2.y, XB3.x, XA4.w, XA5.z);
		vec4 gi9 = vec4(XA6.y, XA7.x, XA6.z, XA5.w);
		vec4 gi10 = vec4(XB4.x, XB3.y, XB5.x, 0.0);
		float en_i = dot(gi0 * vec4(1.76394134, 1.76319768, 1.84226716, 2.12649027), gi0 * vec4(1.76394134, 1.76319768, 1.84226716, 2.12649027)) + dot(gi1 * vec4(1.97097978, 1.92116396, 1.9979069, 1.82644646), gi1 * vec4(1.97097978, 1.92116396, 1.9979069, 1.82644646)) + dot(gi2 * vec4(1.66760053, 2.31989438, 2.51671987, 1.62130112), gi2 * vec4(1.66760053, 2.31989438, 2.51671987, 1.62130112)) + dot(gi3 * vec4(1.86419788, 1.6955513, 2.43456661, 2.61944074), gi3 * vec4(1.86419788, 1.6955513, 2.43456661, 2.61944074)) + dot(gi4 * vec4(2.28034045, 2.11382817, 2.1340319, 2.09534337), gi4 * vec4(2.28034045, 2.11382817, 2.1340319, 2.09534337)) + dot(gi5 * vec4(2.78657341, 0.0, 0.0, 0.0), gi5 * vec4(2.78657341, 0.0, 0.0, 0.0)) + dot(gi6 * vec4(1.9863462, 1.95882157, 1.92152154, 2.10644377), gi6 * vec4(1.9863462, 1.95882157, 1.92152154, 2.10644377)) + dot(gi7 * vec4(2.48800183, 2.2152659, 2.84640717, 2.6643935), gi7 * vec4(2.48800183, 2.2152659, 2.84640717, 2.6643935)) + dot(gi8 * vec4(2.92749782, 2.51595921, 2.39732103, 2.49340593), gi8 * vec4(2.92749782, 2.51595921, 2.39732103, 2.49340593)) + dot(gi9 * vec4(2.68610196, 2.88618172, 2.575844, 2.35532732), gi9 * vec4(2.68610196, 2.88618172, 2.575844, 2.35532732)) + dot(gi10 * vec4(3.01235988, 2.59597854, 2.84418803, 0.0), gi10 * vec4(3.01235988, 2.59597854, 2.84418803, 0.0));
		int nt_i = min(u_trials, 16);
		int lo_i = clamp(int(floor((0.5 * log2(max(en_i * 0.025, 1e-30)) + 1.75) * 1.5 + 0.5)) - (nt_i - 1) / 2, 0, 16 - nt_i);
		float be_i = 1e30;
		int bi_i = 0;
		for (int k = 0; k < nt_i; k++) {
			int e = lo_i + k;
			float s = sc16(e);
			float iv = isc16(e);
			float er = 0.0;
			uint c0 = 0u, c1 = 0u, c2 = 0u, c3 = 0u;
			c0 |= uint(e + 0) << 1u;
			{
				vec4 q = clamp(roundEven(gi0 * (vec4(1.76394134, 1.76319768, 1.84226716, 2.12649027) * iv)), vec4(-32.0, -32.0, -16.0, -16.0), vec4(31.0, 31.0, 15.0, 15.0));
				vec4 d = (q) * (vec4(0.566912278, 0.567151383, 0.542809436, 0.470258441) * s) - gi0;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-32, -32, -16, -16));
				c0 |= v.x << 14u;
				c0 |= v.y << 20u;
				c0 |= v.z << 26u;
				c0 |= v.w << 31u;
				c1 |= v.w >> 1u;
			}
			{
				vec4 q = clamp(roundEven(gi1 * (vec4(1.97097978, 1.92116396, 1.9979069, 1.82644646) * iv)), vec4(-16.0, -8.0, -8.0, -8.0), vec4(15.0, 7.0, 7.0, 7.0));
				vec4 d = (q) * (vec4(0.507361876, 0.520517781, 0.500523823, 0.547511259) * s) - gi1;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-16, -8, -8, -8));
				c1 |= v.x << 4u;
				c1 |= v.y << 9u;
				c1 |= v.z << 13u;
				c1 |= v.w << 17u;
			}
			{
				vec4 q = clamp(roundEven(gi2 * (vec4(1.66760053, 2.31989438, 2.51671987, 1.62130112) * iv)), vec4(-8.0, -8.0, -8.0, -4.0), vec4(7.0, 7.0, 7.0, 3.0));
				vec4 d = (q) * (vec4(0.599663999, 0.431054106, 0.397342593, 0.616788572) * s) - gi2;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-8, -8, -8, -4));
				c1 |= v.x << 21u;
				c1 |= v.y << 25u;
				c1 |= v.z << 29u;
				c2 |= v.z >> 3u;
				c2 |= v.w << 1u;
			}
			{
				vec4 q = clamp(roundEven(gi3 * (vec4(1.86419788, 1.6955513, 2.43456661, 2.61944074) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
				vec4 d = (q) * (vec4(0.53642374, 0.589778676, 0.410750725, 0.38176088) * s) - gi3;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
				c2 |= v.x << 4u;
				c2 |= v.y << 7u;
				c2 |= v.z << 10u;
				c2 |= v.w << 13u;
			}
			{
				vec4 q = clamp(roundEven(gi4 * (vec4(2.28034045, 2.11382817, 2.1340319, 2.09534337) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
				vec4 d = (q) * (vec4(0.438531009, 0.473075349, 0.468596557, 0.477248749) * s) - gi4;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
				c2 |= v.x << 16u;
				c2 |= v.y << 19u;
				c2 |= v.z << 22u;
				c2 |= v.w << 25u;
			}
			{
				vec4 q = clamp(roundEven(gi5 * (vec4(2.78657341, 0.0, 0.0, 0.0) * iv)), vec4(-4.0, 0.0, 0.0, 0.0), vec4(3.0, 0.0, 0.0, 0.0));
				vec4 d = (q) * (vec4(0.358863684, 0.0, 0.0, 0.0) * s) - gi5;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-4, 0, 0, 0));
				c3 |= v.x << 0u;
			}
			{
				vec4 q = clamp(floor(gi6 * (vec4(1.9863462, 1.95882157, 1.92152154, 2.10644377) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.503436912, 0.510511021, 0.520420917, 0.474733773) * s) - gi6;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
				c2 |= v.x << 28u;
				c2 |= v.y << 30u;
				c3 |= v.z << 3u;
				c3 |= v.w << 5u;
			}
			{
				vec4 q = clamp(floor(gi7 * (vec4(2.48800183, 2.2152659, 2.84640717, 2.6643935) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -1.0), vec4(1.0, 1.0, 1.0, 0.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.401928964, 0.451413078, 0.351320082, 0.375319936) * s) - gi7;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -1));
				c3 |= v.x << 7u;
				c3 |= v.y << 9u;
				c3 |= v.z << 11u;
				c3 |= v.w << 13u;
			}
			{
				vec4 q = clamp(floor(gi8 * (vec4(2.92749782, 2.51595921, 2.39732103, 2.49340593) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.341588641, 0.397462723, 0.417132286, 0.401057841) * s) - gi8;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
				c3 |= v.x << 14u;
				c3 |= v.y << 16u;
				c3 |= v.z << 18u;
				c3 |= v.w << 20u;
			}
			{
				vec4 q = clamp(floor(gi9 * (vec4(2.68610196, 2.88618172, 2.575844, 2.35532732) * iv) + 0.0009765625), vec4(-2.0, -2.0, -1.0, -1.0), vec4(1.0, 1.0, 0.0, 0.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.372286687, 0.34647853, 0.388222268, 0.424569439) * s) - gi9;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -1, -1));
				c3 |= v.x << 22u;
				c3 |= v.y << 24u;
				c3 |= v.z << 26u;
				c3 |= v.w << 27u;
			}
			{
				vec4 q = clamp(floor(gi10 * (vec4(3.01235988, 2.59597854, 2.84418803, 0.0) * iv) + 0.0009765625), vec4(-2.0, -1.0, -1.0, 0.0), vec4(1.0, 0.0, 0.0, 0.0));
				vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.0)) * (vec4(0.331965648, 0.385211196, 0.351594195, 0.0) * s) - gi10;
				er += dot(d, d);
				uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -1, 0));
				c3 |= v.x << 28u;
				c3 |= v.y << 30u;
				c3 |= v.z << 31u;
			}
			if (er < be_i) {
				be_i = er;
				bi_i = e;
				wi0 = c0;
				wi1 = c1;
				wi2 = c2;
				wi3 = c3;
			}
		}
		ierr = be_i + nk_i + dr * dr;
		wih = (uint(bi_i) << 1u) | (uint(dq) << 5u);
		wi0 |= uint(dq) << 5u;
	}
	uint w0 = wi0;
	uint w1 = wi1;
	uint w2 = wi2;
	uint w3 = wi3;
	if (u_start == 0) {
		if (texelFetch(u_dup, ivec2(0), 0).r != 0u) {
			w0 = 1u;
			w1 = 0u;
			w2 = 0u;
			w3 = 0u;
		} else if (u_inter != 0) {
		uvec2 cu0w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 0), 0).xy;
		vec4 cu00 = vec4((uvec4(cu0w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu01 = vec4((uvec4(cu0w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu1w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 1), 0).xy;
		vec4 cu10 = vec4((uvec4(cu1w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu11 = vec4((uvec4(cu1w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu2w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 2), 0).xy;
		vec4 cu20 = vec4((uvec4(cu2w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu21 = vec4((uvec4(cu2w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu3w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 3), 0).xy;
		vec4 cu30 = vec4((uvec4(cu3w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu31 = vec4((uvec4(cu3w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu4w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 4), 0).xy;
		vec4 cu40 = vec4((uvec4(cu4w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu41 = vec4((uvec4(cu4w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu5w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 5), 0).xy;
		vec4 cu50 = vec4((uvec4(cu5w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu51 = vec4((uvec4(cu5w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu6w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 6), 0).xy;
		vec4 cu60 = vec4((uvec4(cu6w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu61 = vec4((uvec4(cu6w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 cu7w = texelFetch(u_raw, ivec2(b.x, b.y * 8 + 7), 0).xy;
		vec4 cu70 = vec4((uvec4(cu7w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 cu71 = vec4((uvec4(cu7w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf0w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 0), 0).xy;
		vec4 rf00 = vec4((uvec4(rf0w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf01 = vec4((uvec4(rf0w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf1w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 1), 0).xy;
		vec4 rf10 = vec4((uvec4(rf1w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf11 = vec4((uvec4(rf1w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf2w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 2), 0).xy;
		vec4 rf20 = vec4((uvec4(rf2w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf21 = vec4((uvec4(rf2w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf3w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 3), 0).xy;
		vec4 rf30 = vec4((uvec4(rf3w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf31 = vec4((uvec4(rf3w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf4w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 4), 0).xy;
		vec4 rf40 = vec4((uvec4(rf4w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf41 = vec4((uvec4(rf4w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf5w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 5), 0).xy;
		vec4 rf50 = vec4((uvec4(rf5w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf51 = vec4((uvec4(rf5w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf6w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 6), 0).xy;
		vec4 rf60 = vec4((uvec4(rf6w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf61 = vec4((uvec4(rf6w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 rf7w = texelFetch(u_ref, ivec2(b.x, b.y * 8 + 7), 0).xy;
		vec4 rf70 = vec4((uvec4(rf7w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 rf71 = vec4((uvec4(rf7w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 xr00 = cu00 - rf00;
		vec4 xr01 = cu01 - rf01;
		vec4 xr10 = cu10 - rf10;
		vec4 xr11 = cu11 - rf11;
		vec4 xr20 = cu20 - rf20;
		vec4 xr21 = cu21 - rf21;
		vec4 xr30 = cu30 - rf30;
		vec4 xr31 = cu31 - rf31;
		vec4 xr40 = cu40 - rf40;
		vec4 xr41 = cu41 - rf41;
		vec4 xr50 = cu50 - rf50;
		vec4 xr51 = cu51 - rf51;
		vec4 xr60 = cu60 - rf60;
		vec4 xr61 = cu61 - rf61;
		vec4 xr70 = cu70 - rf70;
		vec4 xr71 = cu71 - rf71;
		uint wp0 = 0u;
		uint wp1 = 0u;
		uint wp2 = 0u;
		uint wp3 = 0u;
		float perr;
		uint wph;
		{
			vec4 Re0 = xr00 + xr01.wzyx;
			vec4 Rd0 = xr00 - xr01.wzyx;
			vec4 Rt0a = vec4(dot(Re0, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd0, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re0, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd0, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt0b = vec4(dot(Re0, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd0, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re0, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd0, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re1 = xr10 + xr11.wzyx;
			vec4 Rd1 = xr10 - xr11.wzyx;
			vec4 Rt1a = vec4(dot(Re1, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd1, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re1, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd1, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt1b = vec4(dot(Re1, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd1, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re1, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd1, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re2 = xr20 + xr21.wzyx;
			vec4 Rd2 = xr20 - xr21.wzyx;
			vec4 Rt2a = vec4(dot(Re2, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd2, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re2, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd2, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt2b = vec4(dot(Re2, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd2, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re2, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd2, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re3 = xr30 + xr31.wzyx;
			vec4 Rd3 = xr30 - xr31.wzyx;
			vec4 Rt3a = vec4(dot(Re3, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd3, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re3, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd3, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt3b = vec4(dot(Re3, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd3, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re3, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd3, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re4 = xr40 + xr41.wzyx;
			vec4 Rd4 = xr40 - xr41.wzyx;
			vec4 Rt4a = vec4(dot(Re4, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd4, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re4, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd4, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt4b = vec4(dot(Re4, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd4, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re4, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd4, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re5 = xr50 + xr51.wzyx;
			vec4 Rd5 = xr50 - xr51.wzyx;
			vec4 Rt5a = vec4(dot(Re5, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd5, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re5, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd5, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt5b = vec4(dot(Re5, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd5, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re5, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd5, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re6 = xr60 + xr61.wzyx;
			vec4 Rd6 = xr60 - xr61.wzyx;
			vec4 Rt6a = vec4(dot(Re6, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd6, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re6, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd6, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt6b = vec4(dot(Re6, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd6, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re6, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd6, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Re7 = xr70 + xr71.wzyx;
			vec4 Rd7 = xr70 - xr71.wzyx;
			vec4 Rt7a = vec4(dot(Re7, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd7, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re7, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd7, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Rt7b = vec4(dot(Re7, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd7, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re7, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd7, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 RE0a = Rt0a + Rt7a;
			vec4 RO0a = Rt0a - Rt7a;
			vec4 RE1a = Rt1a + Rt6a;
			vec4 RO1a = Rt1a - Rt6a;
			vec4 RE2a = Rt2a + Rt5a;
			vec4 RO2a = Rt2a - Rt5a;
			vec4 RE3a = Rt3a + Rt4a;
			vec4 RO3a = Rt3a - Rt4a;
			vec4 RE0b = Rt0b + Rt7b;
			vec4 RO0b = Rt0b - Rt7b;
			vec4 RE1b = Rt1b + Rt6b;
			vec4 RO1b = Rt1b - Rt6b;
			vec4 RE2b = Rt2b + Rt5b;
			vec4 RO2b = Rt2b - Rt5b;
			vec4 RE3b = Rt3b + Rt4b;
			vec4 RO3b = Rt3b - Rt4b;
			vec4 RA0 = 0.353553391 * RE0a + 0.353553391 * RE1a + 0.353553391 * RE2a + 0.353553391 * RE3a;
			vec4 RB0 = 0.353553391 * RE0b + 0.353553391 * RE1b + 0.353553391 * RE2b + 0.353553391 * RE3b;
			vec4 RA1 = 0.49039264 * RO0a + 0.415734806 * RO1a + 0.277785117 * RO2a + 0.097545161 * RO3a;
			vec4 RB1 = 0.49039264 * RO0b + 0.415734806 * RO1b + 0.277785117 * RO2b + 0.097545161 * RO3b;
			vec4 RA2 = 0.461939766 * RE0a + 0.191341716 * RE1a + -0.191341716 * RE2a + -0.461939766 * RE3a;
			vec4 RB2 = 0.461939766 * RE0b + 0.191341716 * RE1b + -0.191341716 * RE2b + -0.461939766 * RE3b;
			vec4 RA3 = 0.415734806 * RO0a + -0.097545161 * RO1a + -0.49039264 * RO2a + -0.277785117 * RO3a;
			vec4 RB3 = 0.415734806 * RO0b + -0.097545161 * RO1b + -0.49039264 * RO2b + -0.277785117 * RO3b;
			vec4 RA4 = 0.353553391 * RE0a + -0.353553391 * RE1a + -0.353553391 * RE2a + 0.353553391 * RE3a;
			vec4 RB4 = 0.353553391 * RE0b + -0.353553391 * RE1b + -0.353553391 * RE2b + 0.353553391 * RE3b;
			vec4 RA5 = 0.277785117 * RO0a + -0.49039264 * RO1a + 0.097545161 * RO2a + 0.415734806 * RO3a;
			vec4 RB5 = 0.277785117 * RO0b + -0.49039264 * RO1b + 0.097545161 * RO2b + 0.415734806 * RO3b;
			vec4 RA6 = 0.191341716 * RE0a + -0.461939766 * RE1a + 0.461939766 * RE2a + -0.191341716 * RE3a;
			vec4 RB6 = 0.191341716 * RE0b + -0.461939766 * RE1b + 0.461939766 * RE2b + -0.191341716 * RE3b;
			vec4 RA7 = 0.097545161 * RO0a + -0.277785117 * RO1a + 0.415734806 * RO2a + -0.49039264 * RO3a;
			vec4 RB7 = 0.097545161 * RO0b + -0.277785117 * RO1b + 0.415734806 * RO2b + -0.49039264 * RO3b;
			float RDC = dot(xr00 + xr01 + xr10 + xr11 + xr20 + xr21 + xr30 + xr31 + xr40 + xr41 + xr50 + xr51 + xr60 + xr61 + xr70 + xr71, vec4(0.125));
			float nk_p = dot(vec4(RB4.w, RB5.w, RB6.z, RB6.w), vec4(RB4.w, RB5.w, RB6.z, RB6.w)) + dot(vec4(RB7.y, RB7.z, RB7.w, 0.0), vec4(RB7.y, RB7.z, RB7.w, 0.0));
			vec4 gp0 = vec4(RDC, RA0.y, RA1.x, RA2.x);
			vec4 gp1 = vec4(RA1.y, RA0.z, RA0.w, RA1.z);
			vec4 gp2 = vec4(RA2.y, RA3.x, RA2.z, RB0.x);
			vec4 gp3 = vec4(RA4.x, RA3.y, RA1.w, RB0.y);
			vec4 gp4 = vec4(RB1.x, RA2.w, RA3.z, RA4.y);
			vec4 gp5 = vec4(RA5.x, RA6.x, RA5.y, RA4.z);
			vec4 gp6 = vec4(RA3.w, RB2.x, RB1.y, RB0.z);
			vec4 gp7 = vec4(RB0.w, RB1.z, RB2.y, RB3.x);
			vec4 gp8 = vec4(RA4.w, RA5.z, RA6.y, RA7.x);
			vec4 gp9 = vec4(RA7.y, RA6.z, RA5.w, RB4.x);
			vec4 gp10 = vec4(RB3.y, RB2.z, RB1.w, RB2.w);
			vec4 gp11 = vec4(RB3.z, RB4.y, RB5.x, RA6.w);
			vec4 gp12 = vec4(RA7.z, RA7.w, RB6.x, RB5.y);
			vec4 gp13 = vec4(RB4.z, RB3.w, RB5.z, RB6.y);
			vec4 gp14 = vec4(RB7.x, 0.0, 0.0, 0.0);
			float en_p = dot(gp0 * vec4(0.884011144, 1.1029574, 1.25157985, 1.166723), gp0 * vec4(0.884011144, 1.1029574, 1.25157985, 1.166723)) + dot(gp1 * vec4(1.27367558, 1.13946147, 1.53020997, 1.66365766), gp1 * vec4(1.27367558, 1.13946147, 1.53020997, 1.66365766)) + dot(gp2 * vec4(1.58273271, 1.47045606, 1.79821153, 1.78561892), gp2 * vec4(1.58273271, 1.47045606, 1.79821153, 1.78561892)) + dot(gp3 * vec4(1.30722791, 1.38946444, 1.32090613, 1.59203424), gp3 * vec4(1.30722791, 1.38946444, 1.32090613, 1.59203424)) + dot(gp4 * vec4(1.70681714, 1.57983489, 1.52698397, 1.54247064), gp4 * vec4(1.70681714, 1.57983489, 1.52698397, 1.54247064)) + dot(gp5 * vec4(1.50906773, 1.46467751, 1.47781681, 1.95745132), gp5 * vec4(1.50906773, 1.46467751, 1.47781681, 1.95745132)) + dot(gp6 * vec4(1.4686358, 1.55051329, 1.72441183, 1.5426318), gp6 * vec4(1.4686358, 1.55051329, 1.72441183, 1.5426318)) + dot(gp7 * vec4(1.9098, 1.73585687, 2.02583799, 1.83472824), gp7 * vec4(1.9098, 1.73585687, 2.02583799, 1.83472824)) + dot(gp8 * vec4(1.81352312, 1.9005796, 1.95999526, 2.07406197), gp8 * vec4(1.81352312, 1.9005796, 1.95999526, 2.07406197)) + dot(gp9 * vec4(1.97560536, 1.78059542, 1.64263766, 1.66634472), gp9 * vec4(1.97560536, 1.78059542, 1.64263766, 1.66634472)) + dot(gp10 * vec4(1.73272676, 1.64945409, 1.98928688, 1.75077143), gp10 * vec4(1.73272676, 1.64945409, 1.98928688, 1.75077143)) + dot(gp11 * vec4(1.86871728, 1.60760326, 1.9503497, 1.70636307), gp11 * vec4(1.86871728, 1.60760326, 1.9503497, 1.70636307)) + dot(gp12 * vec4(1.92386945, 1.74103665, 1.97497956, 1.90792084), gp12 * vec4(1.92386945, 1.74103665, 1.97497956, 1.90792084)) + dot(gp13 * vec4(2.0884874, 1.91742778, 1.81131109, 1.77894346), gp13 * vec4(2.0884874, 1.91742778, 1.81131109, 1.77894346)) + dot(gp14 * vec4(1.92882875, 0.0, 0.0, 0.0), gp14 * vec4(1.92882875, 0.0, 0.0, 0.0));
			int nt_p = min(u_trials, 15);
			int lo_p = clamp(int(floor((0.5 * log2(max(en_p * 0.0175438596, 1e-30)) + 2.6) * 1.4 + 0.5)) - (nt_p - 1) / 2, 0, 15 - nt_p);
			float be_p = 1e30;
			int bi_p = 0;
			for (int k = 0; k < nt_p; k++) {
				int e = lo_p + k;
				float s = sc15(e);
				float iv = isc15(e);
				float er = 0.0;
				uint c0 = 0u, c1 = 0u, c2 = 0u, c3 = 0u;
				c0 = 1u;
				c0 |= uint(e + 1) << 1u;
				{
					vec4 q = clamp(roundEven(gp0 * (vec4(0.884011144, 1.1029574, 1.25157985, 1.166723) * iv)), vec4(-16.0, -8.0, -8.0, -4.0), vec4(15.0, 7.0, 7.0, 3.0));
					vec4 d = (q) * (vec4(1.13120746, 0.90665333, 0.79899017, 0.857101468) * s) - gp0;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-16, -8, -8, -4));
					c0 |= v.x << 5u;
					c0 |= v.y << 10u;
					c0 |= v.z << 14u;
					c0 |= v.w << 18u;
				}
				{
					vec4 q = clamp(roundEven(gp1 * (vec4(1.27367558, 1.13946147, 1.53020997, 1.66365766) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
					vec4 d = (q) * (vec4(0.785129287, 0.877607563, 0.653505086, 0.601085201) * s) - gp1;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
					c0 |= v.x << 21u;
					c0 |= v.y << 24u;
					c0 |= v.z << 27u;
					c0 |= v.w << 30u;
					c1 |= v.w >> 2u;
				}
				{
					vec4 q = clamp(roundEven(gp2 * (vec4(1.58273271, 1.47045606, 1.79821153, 1.78561892) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
					vec4 d = (q) * (vec4(0.631818621, 0.680061124, 0.556108103, 0.56002991) * s) - gp2;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
					c1 |= v.x << 1u;
					c1 |= v.y << 4u;
					c1 |= v.z << 11u;
					c1 |= v.w << 16u;
				}
				{
					vec4 q = clamp(floor(gp3 * (vec4(1.30722791, 1.38946444, 1.32090613, 1.59203424) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.764977548, 0.71970176, 0.757056068, 0.628127194) * s) - gp3;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c1 |= v.x << 7u;
					c1 |= v.y << 9u;
					c1 |= v.z << 14u;
					c1 |= v.w << 19u;
				}
				{
					vec4 q = clamp(floor(gp4 * (vec4(1.70681714, 1.57983489, 1.52698397, 1.54247064) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.585885844, 0.632977537, 0.654885724, 0.648310559) * s) - gp4;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c1 |= v.x << 21u;
					c1 |= v.y << 23u;
					c1 |= v.z << 25u;
					c1 |= v.w << 27u;
				}
				{
					vec4 q = clamp(floor(gp5 * (vec4(1.50906773, 1.46467751, 1.47781681, 1.95745132) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.662660782, 0.682744151, 0.676673858, 0.510868387) * s) - gp5;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c1 |= v.x << 29u;
					c1 |= v.y << 31u;
					c2 |= v.y >> 1u;
					c2 |= v.z << 1u;
					c2 |= v.w << 3u;
				}
				{
					vec4 q = clamp(floor(gp6 * (vec4(1.4686358, 1.55051329, 1.72441183, 1.5426318) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.680904007, 0.644947714, 0.579907874, 0.648242827) * s) - gp6;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c2 |= v.x << 5u;
					c2 |= v.y << 7u;
					c2 |= v.z << 9u;
					c2 |= v.w << 11u;
				}
				{
					vec4 q = clamp(floor(gp7 * (vec4(1.9098, 1.73585687, 2.02583799, 1.83472824) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.523615038, 0.576084363, 0.493622889, 0.545039847) * s) - gp7;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c2 |= v.x << 13u;
					c2 |= v.y << 15u;
					c2 |= v.z << 17u;
					c2 |= v.w << 19u;
				}
				{
					vec4 q = clamp(floor(gp8 * (vec4(1.81352312, 1.9005796, 1.95999526, 2.07406197) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.551412875, 0.526155285, 0.510205316, 0.482145672) * s) - gp8;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c2 |= v.x << 21u;
					c2 |= v.y << 23u;
					c2 |= v.z << 25u;
					c2 |= v.w << 27u;
				}
				{
					vec4 q = clamp(floor(gp9 * (vec4(1.97560536, 1.78059542, 1.64263766, 1.66634472) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -1.0), vec4(1.0, 1.0, 1.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.506173965, 0.561609891, 0.608776984, 0.600115924) * s) - gp9;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -1));
					c2 |= v.x << 29u;
					c2 |= v.y << 31u;
					c3 |= v.y >> 1u;
					c3 |= v.z << 1u;
					c3 |= v.w << 3u;
				}
				{
					vec4 q = clamp(floor(gp10 * (vec4(1.73272676, 1.64945409, 1.98928688, 1.75077143) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -1.0), vec4(1.0, 1.0, 1.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.577125041, 0.606261189, 0.502692703, 0.571176788) * s) - gp10;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -1));
					c3 |= v.x << 4u;
					c3 |= v.y << 6u;
					c3 |= v.z << 8u;
					c3 |= v.w << 10u;
				}
				{
					vec4 q = clamp(floor(gp11 * (vec4(1.86871728, 1.60760326, 1.9503497, 1.70636307) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.535126428, 0.622044022, 0.512728562, 0.586041749) * s) - gp11;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c3 |= v.x << 11u;
					c3 |= v.y << 13u;
					c3 |= v.z << 15u;
					c3 |= v.w << 17u;
				}
				{
					vec4 q = clamp(floor(gp12 * (vec4(1.92386945, 1.74103665, 1.97497956, 1.90792084) * iv) + 0.0009765625), vec4(-2.0, -1.0, -2.0, -2.0), vec4(1.0, 0.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.51978579, 0.574370447, 0.506334354, 0.524130761) * s) - gp12;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -2, -2));
					c3 |= v.x << 19u;
					c3 |= v.y << 21u;
					c3 |= v.z << 22u;
					c3 |= v.w << 24u;
				}
				{
					vec4 q = clamp(floor(gp13 * (vec4(2.0884874, 1.91742778, 1.81131109, 1.77894346) * iv) + 0.0009765625), vec4(-2.0, -1.0, -1.0, -1.0), vec4(1.0, 0.0, 0.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.478815433, 0.521532028, 0.552086279, 0.562131413) * s) - gp13;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -1, -1));
					c3 |= v.x << 26u;
					c3 |= v.y << 28u;
					c3 |= v.z << 29u;
					c3 |= v.w << 30u;
				}
				{
					vec4 q = clamp(floor(gp14 * (vec4(1.92882875, 0.0, 0.0, 0.0) * iv) + 0.0009765625), vec4(-1.0, 0.0, 0.0, 0.0), vec4(0.0, 0.0, 0.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.0, 0.0, 0.0)) * (vec4(0.518449343, 0.0, 0.0, 0.0) * s) - gp14;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-1, 0, 0, 0));
					c3 |= v.x << 31u;
				}
				if (er < be_p) {
					be_p = er;
					bi_p = e;
					wp0 = c0;
					wp1 = c1;
					wp2 = c2;
					wp3 = c3;
				}
			}
			float es = dot(gp0, gp0) + dot(gp1, gp1) + dot(gp2, gp2) + dot(gp3, gp3) + dot(gp4, gp4) + dot(gp5, gp5) + dot(gp6, gp6) + dot(gp7, gp7) + dot(gp8, gp8) + dot(gp9, gp9) + dot(gp10, gp10) + dot(gp11, gp11) + dot(gp12, gp12) + dot(gp13, gp13) + dot(gp14, gp14);
			if (es <= be_p * 1.1) {
				perr = es + nk_p;
				wph = 1u;
				wp0 = 1u;
				wp1 = 0u;
				wp2 = 0u;
				wp3 = 0u;
			} else {
				perr = be_p + nk_p;
				wph = 1u | (uint(bi_p + 1) << 1u);
			}
		}
		if (perr <= ierr) {
			w0 = wp0;
			w1 = wp1;
			w2 = wp2;
			w3 = wp3;
		}
	}
	}
	o = uvec4(w0, w1, w2, w3);
}
`,
		packC: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_raw;
uniform usampler2D u_ref;
uniform usampler2D u_dup;
uniform int u_start;
uniform int u_inter;
uniform uint u_seq;
uniform int u_trials;
uniform int u_plane;
uniform int u_planes;
out uvec4 o;
float sc16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 0.125 : 0.198425131) : (e < 3 ? 0.314980262 : 0.5)) : (e < 6 ? (e < 5 ? 0.793700526 : 1.25992105) : (e < 7 ? 2.0 : 3.1748021))) : (e < 12 ? (e < 10 ? (e < 9 ? 5.0396842 : 8.0) : (e < 11 ? 12.6992084 : 20.1587368)) : (e < 14 ? (e < 13 ? 32.0 : 50.7968337) : (e < 15 ? 80.6349472 : 128.0))));
}
float isc16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 8.0 : 5.0396842) : (e < 3 ? 3.1748021 : 2.0)) : (e < 6 ? (e < 5 ? 1.25992105 : 0.793700526) : (e < 7 ? 0.5 : 0.314980262))) : (e < 12 ? (e < 10 ? (e < 9 ? 0.198425131 : 0.125) : (e < 11 ? 0.0787450656 : 0.0496062829)) : (e < 14 ? (e < 13 ? 0.03125 : 0.0196862664) : (e < 15 ? 0.0124015707 : 0.0078125))));
}
float sc15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 0.125 : (e < 2 ? 0.205083839 : 0.336475048)) : (e < 5 ? (e < 4 ? 0.552044757 : 0.905723664) : (e < 6 ? 1.48599429 : 2.43802731))) : (e < 11 ? (e < 9 ? (e < 8 ? 4.0 : 6.56268285) : (e < 10 ? 10.7672015 : 17.6654322)) : (e < 13 ? (e < 12 ? 28.9831573 : 47.5518173) : (e < 14 ? 78.0168739 : 128.0))));
}
float isc15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 8.0 : (e < 2 ? 4.87605462 : 2.97198858)) : (e < 5 ? (e < 4 ? 1.81144733 : 1.10408951) : (e < 6 ? 0.672950096 : 0.410167678))) : (e < 11 ? (e < 9 ? (e < 8 ? 0.25 : 0.152376707) : (e < 10 ? 0.0928746431 : 0.056607729)) : (e < 13 ? (e < 12 ? 0.0345027973 : 0.0210296905) : (e < 14 ? 0.0128177399 : 0.0078125))));
}
void main() {
	ivec2 f = ivec2(gl_FragCoord.xy);
	int a = (f.y - 136) * 240 + f.x;
	if (a >= 8160) {
		bool st = u_start != 0;
		o = a == 8160 ? uvec4((st ? 2u : 0u) | (texelFetch(u_dup, ivec2(0), 0).r > (st ? 1u : 0u) ? 1u : 0u), u_seq, 1u, 19267u) : uvec4(0u);
		return;
	}
	ivec2 cb = ivec2(a % 120, a / 120);
	uint q0 = 0u, q1 = 0u, q2 = 0u, q3 = 0u;
	for (int p = 0; p < u_planes; p++) {
		int row0 = p == 0 ? 1088 : 1360;
		uvec2 ct00w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 0), 0).xy;
		vec4 ct00 = vec4((uvec4(p == 0 ? ct00w.x : ct00w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct01w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 0), 0).xy;
		vec4 ct01 = vec4((uvec4(p == 0 ? ct01w.x : ct01w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct10w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 1), 0).xy;
		vec4 ct10 = vec4((uvec4(p == 0 ? ct10w.x : ct10w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct11w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 1), 0).xy;
		vec4 ct11 = vec4((uvec4(p == 0 ? ct11w.x : ct11w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct20w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 2), 0).xy;
		vec4 ct20 = vec4((uvec4(p == 0 ? ct20w.x : ct20w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct21w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 2), 0).xy;
		vec4 ct21 = vec4((uvec4(p == 0 ? ct21w.x : ct21w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct30w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 3), 0).xy;
		vec4 ct30 = vec4((uvec4(p == 0 ? ct30w.x : ct30w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct31w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 3), 0).xy;
		vec4 ct31 = vec4((uvec4(p == 0 ? ct31w.x : ct31w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct40w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 4), 0).xy;
		vec4 ct40 = vec4((uvec4(p == 0 ? ct40w.x : ct40w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct41w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 4), 0).xy;
		vec4 ct41 = vec4((uvec4(p == 0 ? ct41w.x : ct41w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct50w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 5), 0).xy;
		vec4 ct50 = vec4((uvec4(p == 0 ? ct50w.x : ct50w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct51w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 5), 0).xy;
		vec4 ct51 = vec4((uvec4(p == 0 ? ct51w.x : ct51w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct60w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 6), 0).xy;
		vec4 ct60 = vec4((uvec4(p == 0 ? ct60w.x : ct60w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct61w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 6), 0).xy;
		vec4 ct61 = vec4((uvec4(p == 0 ? ct61w.x : ct61w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct70w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 7), 0).xy;
		vec4 ct70 = vec4((uvec4(p == 0 ? ct70w.x : ct70w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		uvec2 ct71w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 7), 0).xy;
		vec4 ct71 = vec4((uvec4(p == 0 ? ct71w.x : ct71w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
		vec4 xi00 = ct00 - 128.0;
		vec4 xi01 = ct01 - 128.0;
		vec4 xi10 = ct10 - 128.0;
		vec4 xi11 = ct11 - 128.0;
		vec4 xi20 = ct20 - 128.0;
		vec4 xi21 = ct21 - 128.0;
		vec4 xi30 = ct30 - 128.0;
		vec4 xi31 = ct31 - 128.0;
		vec4 xi40 = ct40 - 128.0;
		vec4 xi41 = ct41 - 128.0;
		vec4 xi50 = ct50 - 128.0;
		vec4 xi51 = ct51 - 128.0;
		vec4 xi60 = ct60 - 128.0;
		vec4 xi61 = ct61 - 128.0;
		vec4 xi70 = ct70 - 128.0;
		vec4 xi71 = ct71 - 128.0;
		uint wi0 = 0u;
		uint wi1 = 0u;
		float ierr;
		uint wih;
		{
			vec4 Xe0 = xi00 + xi01.wzyx;
			vec4 Xd0 = xi00 - xi01.wzyx;
			vec4 Xt0a = vec4(dot(Xe0, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd0, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe0, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd0, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt0b = vec4(dot(Xe0, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd0, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe0, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd0, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe1 = xi10 + xi11.wzyx;
			vec4 Xd1 = xi10 - xi11.wzyx;
			vec4 Xt1a = vec4(dot(Xe1, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd1, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe1, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd1, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt1b = vec4(dot(Xe1, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd1, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe1, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd1, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe2 = xi20 + xi21.wzyx;
			vec4 Xd2 = xi20 - xi21.wzyx;
			vec4 Xt2a = vec4(dot(Xe2, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd2, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe2, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd2, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt2b = vec4(dot(Xe2, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd2, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe2, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd2, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe3 = xi30 + xi31.wzyx;
			vec4 Xd3 = xi30 - xi31.wzyx;
			vec4 Xt3a = vec4(dot(Xe3, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd3, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe3, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd3, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt3b = vec4(dot(Xe3, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd3, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe3, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd3, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe4 = xi40 + xi41.wzyx;
			vec4 Xd4 = xi40 - xi41.wzyx;
			vec4 Xt4a = vec4(dot(Xe4, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd4, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe4, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd4, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt4b = vec4(dot(Xe4, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd4, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe4, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd4, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe5 = xi50 + xi51.wzyx;
			vec4 Xd5 = xi50 - xi51.wzyx;
			vec4 Xt5a = vec4(dot(Xe5, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd5, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe5, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd5, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt5b = vec4(dot(Xe5, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd5, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe5, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd5, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe6 = xi60 + xi61.wzyx;
			vec4 Xd6 = xi60 - xi61.wzyx;
			vec4 Xt6a = vec4(dot(Xe6, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd6, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe6, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd6, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt6b = vec4(dot(Xe6, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd6, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe6, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd6, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 Xe7 = xi70 + xi71.wzyx;
			vec4 Xd7 = xi70 - xi71.wzyx;
			vec4 Xt7a = vec4(dot(Xe7, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Xd7, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Xe7, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Xd7, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
			vec4 Xt7b = vec4(dot(Xe7, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Xd7, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Xe7, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Xd7, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
			vec4 XE0a = Xt0a + Xt7a;
			vec4 XO0a = Xt0a - Xt7a;
			vec4 XE1a = Xt1a + Xt6a;
			vec4 XO1a = Xt1a - Xt6a;
			vec4 XE2a = Xt2a + Xt5a;
			vec4 XO2a = Xt2a - Xt5a;
			vec4 XE3a = Xt3a + Xt4a;
			vec4 XO3a = Xt3a - Xt4a;
			vec4 XE0b = Xt0b + Xt7b;
			vec4 XO0b = Xt0b - Xt7b;
			vec4 XE1b = Xt1b + Xt6b;
			vec4 XO1b = Xt1b - Xt6b;
			vec4 XE2b = Xt2b + Xt5b;
			vec4 XO2b = Xt2b - Xt5b;
			vec4 XE3b = Xt3b + Xt4b;
			vec4 XO3b = Xt3b - Xt4b;
			vec4 XA0 = 0.353553391 * XE0a + 0.353553391 * XE1a + 0.353553391 * XE2a + 0.353553391 * XE3a;
			vec4 XB0 = 0.353553391 * XE0b + 0.353553391 * XE1b + 0.353553391 * XE2b + 0.353553391 * XE3b;
			vec4 XA1 = 0.49039264 * XO0a + 0.415734806 * XO1a + 0.277785117 * XO2a + 0.097545161 * XO3a;
			vec4 XB1 = 0.49039264 * XO0b + 0.415734806 * XO1b + 0.277785117 * XO2b + 0.097545161 * XO3b;
			vec4 XA2 = 0.461939766 * XE0a + 0.191341716 * XE1a + -0.191341716 * XE2a + -0.461939766 * XE3a;
			vec4 XB2 = 0.461939766 * XE0b + 0.191341716 * XE1b + -0.191341716 * XE2b + -0.461939766 * XE3b;
			vec4 XA3 = 0.415734806 * XO0a + -0.097545161 * XO1a + -0.49039264 * XO2a + -0.277785117 * XO3a;
			vec4 XB3 = 0.415734806 * XO0b + -0.097545161 * XO1b + -0.49039264 * XO2b + -0.277785117 * XO3b;
			vec4 XA4 = 0.353553391 * XE0a + -0.353553391 * XE1a + -0.353553391 * XE2a + 0.353553391 * XE3a;
			vec4 XB4 = 0.353553391 * XE0b + -0.353553391 * XE1b + -0.353553391 * XE2b + 0.353553391 * XE3b;
			vec4 XA5 = 0.277785117 * XO0a + -0.49039264 * XO1a + 0.097545161 * XO2a + 0.415734806 * XO3a;
			vec4 XB5 = 0.277785117 * XO0b + -0.49039264 * XO1b + 0.097545161 * XO2b + 0.415734806 * XO3b;
			vec4 XA6 = 0.191341716 * XE0a + -0.461939766 * XE1a + 0.461939766 * XE2a + -0.191341716 * XE3a;
			vec4 XB6 = 0.191341716 * XE0b + -0.461939766 * XE1b + 0.461939766 * XE2b + -0.191341716 * XE3b;
			vec4 XA7 = 0.097545161 * XO0a + -0.277785117 * XO1a + 0.415734806 * XO2a + -0.49039264 * XO3a;
			vec4 XB7 = 0.097545161 * XO0b + -0.277785117 * XO1b + 0.415734806 * XO2b + -0.49039264 * XO3b;
			float XDC = dot(xi00 + xi01 + xi10 + xi11 + xi20 + xi21 + xi30 + xi31 + xi40 + xi41 + xi50 + xi51 + xi60 + xi61 + xi70 + xi71, vec4(0.125));
			float dq = clamp(floor((XDC - -1024.0) * 0.125), 0.0, 255.0);
			float dr = (dq + 0.5) * 8.0 + -1024.0 - XDC;
			float nk_i = dot(vec4(XB0.w, XB1.y, XB1.z, XB1.w), vec4(XB0.w, XB1.y, XB1.z, XB1.w)) + dot(vec4(XB2.x, XB2.y, XB2.z, XB2.w), vec4(XB2.x, XB2.y, XB2.z, XB2.w)) + dot(vec4(XB3.x, XB3.y, XB3.z, XB3.w), vec4(XB3.x, XB3.y, XB3.z, XB3.w)) + dot(vec4(XA4.w, XB4.x, XB4.y, XB4.z), vec4(XA4.w, XB4.x, XB4.y, XB4.z)) + dot(vec4(XB4.w, XA5.y, XA5.z, XA5.w), vec4(XB4.w, XA5.y, XA5.z, XA5.w)) + dot(vec4(XB5.x, XB5.y, XB5.z, XB5.w), vec4(XB5.x, XB5.y, XB5.z, XB5.w)) + dot(vec4(XA6.y, XA6.z, XA6.w, XB6.x), vec4(XA6.y, XA6.z, XA6.w, XB6.x)) + dot(vec4(XB6.y, XB6.z, XB6.w, XA7.x), vec4(XB6.y, XB6.z, XB6.w, XA7.x)) + dot(vec4(XA7.y, XA7.z, XA7.w, XB7.x), vec4(XA7.y, XA7.z, XA7.w, XB7.x)) + dot(vec4(XB7.y, XB7.z, XB7.w, 0.0), vec4(XB7.y, XB7.z, XB7.w, 0.0));
			vec4 gi0 = vec4(XA0.y, XA1.x, XA2.x, XA1.y);
			vec4 gi1 = vec4(XA0.z, XA0.w, XA1.z, XA2.y);
			vec4 gi2 = vec4(XA3.x, 0.0, 0.0, 0.0);
			vec4 gi3 = vec4(XA4.x, XA3.y, XA2.z, XA1.w);
			vec4 gi4 = vec4(XB0.x, XB0.y, XB1.x, XA2.w);
			vec4 gi5 = vec4(XA3.z, XA4.y, XA5.x, XA6.x);
			vec4 gi6 = vec4(XA4.z, XA3.w, XB0.z, 0.0);
			float en_i = dot(gi0 * vec4(0.848081925, 0.827656159, 0.939414067, 1.02739801), gi0 * vec4(0.848081925, 0.827656159, 0.939414067, 1.02739801)) + dot(gi1 * vec4(0.934374697, 1.43189455, 1.55792429, 1.53762729), gi1 * vec4(0.934374697, 1.43189455, 1.55792429, 1.53762729)) + dot(gi2 * vec4(1.42164511, 0.0, 0.0, 0.0), gi2 * vec4(1.42164511, 0.0, 0.0, 0.0)) + dot(gi3 * vec4(1.22834282, 1.42957593, 1.40667923, 1.45645664), gi3 * vec4(1.22834282, 1.42957593, 1.40667923, 1.45645664)) + dot(gi4 * vec4(1.21190198, 1.63370393, 1.37346314, 1.38804318), gi4 * vec4(1.21190198, 1.63370393, 1.37346314, 1.38804318)) + dot(gi5 * vec4(1.38568676, 1.3307298, 1.63761845, 1.56521866), gi5 * vec4(1.38568676, 1.3307298, 1.63761845, 1.56521866)) + dot(gi6 * vec4(1.64204522, 1.64831488, 1.54242666, 0.0), gi6 * vec4(1.64204522, 1.64831488, 1.54242666, 0.0));
			int nt_i = min(u_trials, 16);
			int lo_i = clamp(int(floor((0.5 * log2(max(en_i * 0.0416666667, 1e-30)) + 2.75) * 1.5 + 0.5)) - (nt_i - 1) / 2, 0, 16 - nt_i);
			float be_i = 1e30;
			int bi_i = 0;
			for (int k = 0; k < nt_i; k++) {
				int e = lo_i + k;
				float s = sc16(e);
				float iv = isc16(e);
				float er = 0.0;
				uint c0 = 0u, c1 = 0u;
				c0 |= uint(e + 0) << 1u;
				{
					vec4 q = clamp(roundEven(gi0 * (vec4(0.848081925, 0.827656159, 0.939414067, 1.02739801) * iv)), vec4(-8.0, -8.0, -4.0, -4.0), vec4(7.0, 7.0, 3.0, 3.0));
					vec4 d = (q) * (vec4(1.17913137, 1.20823121, 1.06449332, 0.973332623) * s) - gi0;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-8, -8, -4, -4));
					c0 |= v.x << 13u;
					c0 |= v.y << 17u;
					c0 |= v.z << 21u;
					c0 |= v.w << 24u;
				}
				{
					vec4 q = clamp(roundEven(gi1 * (vec4(0.934374697, 1.43189455, 1.55792429, 1.53762729) * iv)), vec4(-4.0, -4.0, -4.0, -4.0), vec4(3.0, 3.0, 3.0, 3.0));
					vec4 d = (q) * (vec4(1.07023446, 0.69837545, 0.641879714, 0.65035266) * s) - gi1;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, -4, -4));
					c0 |= v.x << 27u;
					c0 |= v.y << 30u;
					c1 |= v.y >> 2u;
					c1 |= v.z << 1u;
					c1 |= v.w << 4u;
				}
				{
					vec4 q = clamp(roundEven(gi2 * (vec4(1.42164511, 0.0, 0.0, 0.0) * iv)), vec4(-4.0, 0.0, 0.0, 0.0), vec4(3.0, 0.0, 0.0, 0.0));
					vec4 d = (q) * (vec4(0.703410429, 0.0, 0.0, 0.0) * s) - gi2;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-4, 0, 0, 0));
					c1 |= v.x << 7u;
				}
				{
					vec4 q = clamp(floor(gi3 * (vec4(1.22834282, 1.42957593, 1.40667923, 1.45645664) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.814104977, 0.699508142, 0.710894123, 0.686597851) * s) - gi3;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
					c1 |= v.x << 10u;
					c1 |= v.y << 12u;
					c1 |= v.z << 14u;
					c1 |= v.w << 16u;
				}
				{
					vec4 q = clamp(floor(gi4 * (vec4(1.21190198, 1.63370393, 1.37346314, 1.38804318) * iv) + 0.0009765625), vec4(-2.0, -2.0, -1.0, -1.0), vec4(1.0, 1.0, 0.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.825149239, 0.612106014, 0.72808652, 0.720438681) * s) - gi4;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -1, -1));
					c1 |= v.x << 18u;
					c1 |= v.y << 20u;
					c1 |= v.z << 22u;
					c1 |= v.w << 23u;
				}
				{
					vec4 q = clamp(floor(gi5 * (vec4(1.38568676, 1.3307298, 1.63761845, 1.56521866) * iv) + 0.0009765625), vec4(-1.0, -1.0, -2.0, -1.0), vec4(0.0, 0.0, 1.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.721663821, 0.751467354, 0.610642852, 0.638888369) * s) - gi5;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -2, -1));
					c1 |= v.x << 24u;
					c1 |= v.y << 25u;
					c1 |= v.z << 26u;
					c1 |= v.w << 28u;
				}
				{
					vec4 q = clamp(floor(gi6 * (vec4(1.64204522, 1.64831488, 1.54242666, 0.0) * iv) + 0.0009765625), vec4(-1.0, -1.0, -1.0, 0.0), vec4(0.0, 0.0, 0.0, 0.0));
					vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.0)) * (vec4(0.608996625, 0.606680199, 0.648329044, 0.0) * s) - gi6;
					er += dot(d, d);
					uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -1, 0));
					c1 |= v.x << 29u;
					c1 |= v.y << 30u;
					c1 |= v.z << 31u;
				}
				if (er < be_i) {
					be_i = er;
					bi_i = e;
					wi0 = c0;
					wi1 = c1;
				}
			}
			ierr = be_i + nk_i + dr * dr;
			wih = (uint(bi_i) << 1u) | (uint(dq) << 5u);
			wi0 |= uint(dq) << 5u;
		}
		uint w0 = wi0;
		uint w1 = wi1;
		if (u_start == 0) {
			if (texelFetch(u_dup, ivec2(0), 0).r != 0u) {
				w0 = 1u;
				w1 = 0u;
			} else if (u_inter != 0) {
			uvec2 cu00w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 0), 0).xy;
			vec4 cu00 = vec4((uvec4(p == 0 ? cu00w.x : cu00w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu01w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 0), 0).xy;
			vec4 cu01 = vec4((uvec4(p == 0 ? cu01w.x : cu01w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu10w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 1), 0).xy;
			vec4 cu10 = vec4((uvec4(p == 0 ? cu10w.x : cu10w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu11w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 1), 0).xy;
			vec4 cu11 = vec4((uvec4(p == 0 ? cu11w.x : cu11w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu20w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 2), 0).xy;
			vec4 cu20 = vec4((uvec4(p == 0 ? cu20w.x : cu20w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu21w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 2), 0).xy;
			vec4 cu21 = vec4((uvec4(p == 0 ? cu21w.x : cu21w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu30w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 3), 0).xy;
			vec4 cu30 = vec4((uvec4(p == 0 ? cu30w.x : cu30w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu31w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 3), 0).xy;
			vec4 cu31 = vec4((uvec4(p == 0 ? cu31w.x : cu31w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu40w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 4), 0).xy;
			vec4 cu40 = vec4((uvec4(p == 0 ? cu40w.x : cu40w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu41w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 4), 0).xy;
			vec4 cu41 = vec4((uvec4(p == 0 ? cu41w.x : cu41w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu50w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 5), 0).xy;
			vec4 cu50 = vec4((uvec4(p == 0 ? cu50w.x : cu50w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu51w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 5), 0).xy;
			vec4 cu51 = vec4((uvec4(p == 0 ? cu51w.x : cu51w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu60w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 6), 0).xy;
			vec4 cu60 = vec4((uvec4(p == 0 ? cu60w.x : cu60w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu61w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 6), 0).xy;
			vec4 cu61 = vec4((uvec4(p == 0 ? cu61w.x : cu61w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu70w = texelFetch(u_raw, ivec2(cb.x * 2 + 0, 1088 + cb.y * 8 + 7), 0).xy;
			vec4 cu70 = vec4((uvec4(p == 0 ? cu70w.x : cu70w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 cu71w = texelFetch(u_raw, ivec2(cb.x * 2 + 1, 1088 + cb.y * 8 + 7), 0).xy;
			vec4 cu71 = vec4((uvec4(p == 0 ? cu71w.x : cu71w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf0w = texelFetch(u_ref, ivec2(0 + cb.x, row0 + cb.y * 4 + 0), 0).xy;
			vec4 rf00 = vec4((uvec4(rf0w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf01 = vec4((uvec4(rf0w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf1w = texelFetch(u_ref, ivec2(120 + cb.x, row0 + cb.y * 4 + 0), 0).xy;
			vec4 rf10 = vec4((uvec4(rf1w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf11 = vec4((uvec4(rf1w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf2w = texelFetch(u_ref, ivec2(0 + cb.x, row0 + cb.y * 4 + 1), 0).xy;
			vec4 rf20 = vec4((uvec4(rf2w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf21 = vec4((uvec4(rf2w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf3w = texelFetch(u_ref, ivec2(120 + cb.x, row0 + cb.y * 4 + 1), 0).xy;
			vec4 rf30 = vec4((uvec4(rf3w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf31 = vec4((uvec4(rf3w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf4w = texelFetch(u_ref, ivec2(0 + cb.x, row0 + cb.y * 4 + 2), 0).xy;
			vec4 rf40 = vec4((uvec4(rf4w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf41 = vec4((uvec4(rf4w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf5w = texelFetch(u_ref, ivec2(120 + cb.x, row0 + cb.y * 4 + 2), 0).xy;
			vec4 rf50 = vec4((uvec4(rf5w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf51 = vec4((uvec4(rf5w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf6w = texelFetch(u_ref, ivec2(0 + cb.x, row0 + cb.y * 4 + 3), 0).xy;
			vec4 rf60 = vec4((uvec4(rf6w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf61 = vec4((uvec4(rf6w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			uvec2 rf7w = texelFetch(u_ref, ivec2(120 + cb.x, row0 + cb.y * 4 + 3), 0).xy;
			vec4 rf70 = vec4((uvec4(rf7w.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 rf71 = vec4((uvec4(rf7w.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
			vec4 xr00 = cu00 - rf00;
			vec4 xr01 = cu01 - rf01;
			vec4 xr10 = cu10 - rf10;
			vec4 xr11 = cu11 - rf11;
			vec4 xr20 = cu20 - rf20;
			vec4 xr21 = cu21 - rf21;
			vec4 xr30 = cu30 - rf30;
			vec4 xr31 = cu31 - rf31;
			vec4 xr40 = cu40 - rf40;
			vec4 xr41 = cu41 - rf41;
			vec4 xr50 = cu50 - rf50;
			vec4 xr51 = cu51 - rf51;
			vec4 xr60 = cu60 - rf60;
			vec4 xr61 = cu61 - rf61;
			vec4 xr70 = cu70 - rf70;
			vec4 xr71 = cu71 - rf71;
			uint wp0 = 0u;
			uint wp1 = 0u;
			float perr;
			uint wph;
			{
				vec4 Re0 = xr00 + xr01.wzyx;
				vec4 Rd0 = xr00 - xr01.wzyx;
				vec4 Rt0a = vec4(dot(Re0, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd0, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re0, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd0, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt0b = vec4(dot(Re0, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd0, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re0, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd0, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re1 = xr10 + xr11.wzyx;
				vec4 Rd1 = xr10 - xr11.wzyx;
				vec4 Rt1a = vec4(dot(Re1, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd1, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re1, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd1, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt1b = vec4(dot(Re1, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd1, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re1, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd1, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re2 = xr20 + xr21.wzyx;
				vec4 Rd2 = xr20 - xr21.wzyx;
				vec4 Rt2a = vec4(dot(Re2, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd2, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re2, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd2, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt2b = vec4(dot(Re2, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd2, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re2, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd2, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re3 = xr30 + xr31.wzyx;
				vec4 Rd3 = xr30 - xr31.wzyx;
				vec4 Rt3a = vec4(dot(Re3, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd3, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re3, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd3, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt3b = vec4(dot(Re3, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd3, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re3, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd3, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re4 = xr40 + xr41.wzyx;
				vec4 Rd4 = xr40 - xr41.wzyx;
				vec4 Rt4a = vec4(dot(Re4, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd4, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re4, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd4, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt4b = vec4(dot(Re4, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd4, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re4, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd4, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re5 = xr50 + xr51.wzyx;
				vec4 Rd5 = xr50 - xr51.wzyx;
				vec4 Rt5a = vec4(dot(Re5, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd5, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re5, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd5, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt5b = vec4(dot(Re5, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd5, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re5, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd5, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re6 = xr60 + xr61.wzyx;
				vec4 Rd6 = xr60 - xr61.wzyx;
				vec4 Rt6a = vec4(dot(Re6, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd6, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re6, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd6, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt6b = vec4(dot(Re6, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd6, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re6, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd6, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 Re7 = xr70 + xr71.wzyx;
				vec4 Rd7 = xr70 - xr71.wzyx;
				vec4 Rt7a = vec4(dot(Re7, vec4(0.353553391, 0.353553391, 0.353553391, 0.353553391)), dot(Rd7, vec4(0.49039264, 0.415734806, 0.277785117, 0.097545161)), dot(Re7, vec4(0.461939766, 0.191341716, -0.191341716, -0.461939766)), dot(Rd7, vec4(0.415734806, -0.097545161, -0.49039264, -0.277785117)));
				vec4 Rt7b = vec4(dot(Re7, vec4(0.353553391, -0.353553391, -0.353553391, 0.353553391)), dot(Rd7, vec4(0.277785117, -0.49039264, 0.097545161, 0.415734806)), dot(Re7, vec4(0.191341716, -0.461939766, 0.461939766, -0.191341716)), dot(Rd7, vec4(0.097545161, -0.277785117, 0.415734806, -0.49039264)));
				vec4 RE0a = Rt0a + Rt7a;
				vec4 RO0a = Rt0a - Rt7a;
				vec4 RE1a = Rt1a + Rt6a;
				vec4 RO1a = Rt1a - Rt6a;
				vec4 RE2a = Rt2a + Rt5a;
				vec4 RO2a = Rt2a - Rt5a;
				vec4 RE3a = Rt3a + Rt4a;
				vec4 RO3a = Rt3a - Rt4a;
				vec4 RE0b = Rt0b + Rt7b;
				vec4 RO0b = Rt0b - Rt7b;
				vec4 RE1b = Rt1b + Rt6b;
				vec4 RO1b = Rt1b - Rt6b;
				vec4 RE2b = Rt2b + Rt5b;
				vec4 RO2b = Rt2b - Rt5b;
				vec4 RE3b = Rt3b + Rt4b;
				vec4 RO3b = Rt3b - Rt4b;
				vec4 RA0 = 0.353553391 * RE0a + 0.353553391 * RE1a + 0.353553391 * RE2a + 0.353553391 * RE3a;
				vec4 RB0 = 0.353553391 * RE0b + 0.353553391 * RE1b + 0.353553391 * RE2b + 0.353553391 * RE3b;
				vec4 RA1 = 0.49039264 * RO0a + 0.415734806 * RO1a + 0.277785117 * RO2a + 0.097545161 * RO3a;
				vec4 RB1 = 0.49039264 * RO0b + 0.415734806 * RO1b + 0.277785117 * RO2b + 0.097545161 * RO3b;
				vec4 RA2 = 0.461939766 * RE0a + 0.191341716 * RE1a + -0.191341716 * RE2a + -0.461939766 * RE3a;
				vec4 RB2 = 0.461939766 * RE0b + 0.191341716 * RE1b + -0.191341716 * RE2b + -0.461939766 * RE3b;
				vec4 RA3 = 0.415734806 * RO0a + -0.097545161 * RO1a + -0.49039264 * RO2a + -0.277785117 * RO3a;
				vec4 RB3 = 0.415734806 * RO0b + -0.097545161 * RO1b + -0.49039264 * RO2b + -0.277785117 * RO3b;
				vec4 RA4 = 0.353553391 * RE0a + -0.353553391 * RE1a + -0.353553391 * RE2a + 0.353553391 * RE3a;
				vec4 RB4 = 0.353553391 * RE0b + -0.353553391 * RE1b + -0.353553391 * RE2b + 0.353553391 * RE3b;
				vec4 RA5 = 0.277785117 * RO0a + -0.49039264 * RO1a + 0.097545161 * RO2a + 0.415734806 * RO3a;
				vec4 RB5 = 0.277785117 * RO0b + -0.49039264 * RO1b + 0.097545161 * RO2b + 0.415734806 * RO3b;
				vec4 RA6 = 0.191341716 * RE0a + -0.461939766 * RE1a + 0.461939766 * RE2a + -0.191341716 * RE3a;
				vec4 RB6 = 0.191341716 * RE0b + -0.461939766 * RE1b + 0.461939766 * RE2b + -0.191341716 * RE3b;
				vec4 RA7 = 0.097545161 * RO0a + -0.277785117 * RO1a + 0.415734806 * RO2a + -0.49039264 * RO3a;
				vec4 RB7 = 0.097545161 * RO0b + -0.277785117 * RO1b + 0.415734806 * RO2b + -0.49039264 * RO3b;
				float RDC = dot(xr00 + xr01 + xr10 + xr11 + xr20 + xr21 + xr30 + xr31 + xr40 + xr41 + xr50 + xr51 + xr60 + xr61 + xr70 + xr71, vec4(0.125));
				float nk_p = dot(vec4(RB1.w, RB2.z, RB2.w, RB3.y), vec4(RB1.w, RB2.z, RB2.w, RB3.y)) + dot(vec4(RB3.z, RB3.w, RB4.x, RB4.y), vec4(RB3.z, RB3.w, RB4.x, RB4.y)) + dot(vec4(RB4.z, RB4.w, RA5.w, RB5.x), vec4(RB4.z, RB4.w, RA5.w, RB5.x)) + dot(vec4(RB5.y, RB5.z, RB5.w, RA6.z), vec4(RB5.y, RB5.z, RB5.w, RA6.z)) + dot(vec4(RA6.w, RB6.x, RB6.y, RB6.z), vec4(RA6.w, RB6.x, RB6.y, RB6.z)) + dot(vec4(RB6.w, RA7.y, RA7.z, RA7.w), vec4(RB6.w, RA7.y, RA7.z, RA7.w)) + dot(vec4(RB7.x, RB7.y, RB7.z, RB7.w), vec4(RB7.x, RB7.y, RB7.z, RB7.w));
				vec4 gp0 = vec4(RDC, RA0.y, RA1.x, RA2.x);
				vec4 gp1 = vec4(RA1.y, RA0.z, 0.0, 0.0);
				vec4 gp2 = vec4(RA0.w, RA1.z, RA2.y, RA3.x);
				vec4 gp3 = vec4(RA4.x, RA3.y, RA2.z, RA1.w);
				vec4 gp4 = vec4(RB0.x, RB0.y, RB1.x, RA2.w);
				vec4 gp5 = vec4(RA3.z, RA4.y, RA5.x, RA6.x);
				vec4 gp6 = vec4(RA5.y, RA4.z, RA3.w, RB2.x);
				vec4 gp7 = vec4(RB1.y, RB0.z, RB0.w, RB1.z);
				vec4 gp8 = vec4(RB2.y, RB3.x, RA4.w, RA5.z);
				vec4 gp9 = vec4(RA6.y, RA7.x, 0.0, 0.0);
				float en_p = dot(gp0 * vec4(1.00106165, 1.3082737, 0.972695251, 1.5041705), gp0 * vec4(1.00106165, 1.3082737, 0.972695251, 1.5041705)) + dot(gp1 * vec4(1.50312224, 1.2799003, 0.0, 0.0), gp1 * vec4(1.50312224, 1.2799003, 0.0, 0.0)) + dot(gp2 * vec4(1.24364219, 1.45654239, 1.50556572, 1.52282375), gp2 * vec4(1.24364219, 1.45654239, 1.50556572, 1.52282375)) + dot(gp3 * vec4(1.65173653, 1.43178131, 1.36007202, 1.33350628), gp3 * vec4(1.65173653, 1.43178131, 1.36007202, 1.33350628)) + dot(gp4 * vec4(1.33227601, 1.30472899, 1.65561981, 1.34258999), gp4 * vec4(1.33227601, 1.30472899, 1.65561981, 1.34258999)) + dot(gp5 * vec4(1.39455058, 1.35210797, 1.62807946, 1.54074582), gp5 * vec4(1.39455058, 1.35210797, 1.62807946, 1.54074582)) + dot(gp6 * vec4(1.35878615, 1.62479133, 1.60677993, 1.53768267), gp6 * vec4(1.35878615, 1.62479133, 1.60677993, 1.53768267)) + dot(gp7 * vec4(1.68871708, 1.30906828, 1.37438101, 1.54717781), gp7 * vec4(1.68871708, 1.30906828, 1.37438101, 1.54717781)) + dot(gp8 * vec4(1.50833318, 1.49064451, 1.51793102, 1.57105452), gp8 * vec4(1.50833318, 1.49064451, 1.51793102, 1.57105452)) + dot(gp9 * vec4(1.61798035, 1.55031714, 0.0, 0.0), gp9 * vec4(1.61798035, 1.55031714, 0.0, 0.0));
				int nt_p = min(u_trials, 15);
				int lo_p = clamp(int(floor((0.5 * log2(max(en_p * 0.0277777778, 1e-30)) + 2.5) * 1.4 + 0.5)) - (nt_p - 1) / 2, 0, 15 - nt_p);
				float be_p = 1e30;
				int bi_p = 0;
				for (int k = 0; k < nt_p; k++) {
					int e = lo_p + k;
					float s = sc15(e);
					float iv = isc15(e);
					float er = 0.0;
					uint c0 = 0u, c1 = 0u;
					c0 = 1u;
					c0 |= uint(e + 1) << 1u;
					{
						vec4 q = clamp(roundEven(gp0 * (vec4(1.00106165, 1.3082737, 0.972695251, 1.5041705) * iv)), vec4(-16.0, -8.0, -4.0, -4.0), vec4(15.0, 7.0, 3.0, 3.0));
						vec4 d = (q) * (vec4(0.998939478, 0.764366047, 1.02807123, 0.664818252) * s) - gp0;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-16, -8, -4, -4));
						c0 |= v.x << 5u;
						c0 |= v.y << 10u;
						c0 |= v.z << 14u;
						c0 |= v.w << 17u;
					}
					{
						vec4 q = clamp(roundEven(gp1 * (vec4(1.50312224, 1.2799003, 0.0, 0.0) * iv)), vec4(-4.0, -4.0, 0.0, 0.0), vec4(3.0, 3.0, 0.0, 0.0));
						vec4 d = (q) * (vec4(0.665281885, 0.781310858, 0.0, 0.0) * s) - gp1;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-4, -4, 0, 0));
						c0 |= v.x << 20u;
						c0 |= v.y << 23u;
					}
					{
						vec4 q = clamp(floor(gp2 * (vec4(1.24364219, 1.45654239, 1.50556572, 1.52282375) * iv) + 0.0009765625), vec4(-2.0, -2.0, -2.0, -2.0), vec4(1.0, 1.0, 1.0, 1.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.804089801, 0.686557432, 0.664202159, 0.656674813) * s) - gp2;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-2, -2, -2, -2));
						c0 |= v.x << 26u;
						c0 |= v.y << 28u;
						c0 |= v.z << 30u;
						c1 |= v.w << 0u;
					}
					{
						vec4 q = clamp(floor(gp3 * (vec4(1.65173653, 1.43178131, 1.36007202, 1.33350628) * iv) + 0.0009765625), vec4(-2.0, -1.0, -1.0, -1.0), vec4(1.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.605423434, 0.698430684, 0.735255183, 0.74990273) * s) - gp3;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -1, -1));
						c1 |= v.x << 2u;
						c1 |= v.y << 4u;
						c1 |= v.z << 5u;
						c1 |= v.w << 6u;
					}
					{
						vec4 q = clamp(floor(gp4 * (vec4(1.33227601, 1.30472899, 1.65561981, 1.34258999) * iv) + 0.0009765625), vec4(-2.0, -1.0, -2.0, -1.0), vec4(1.0, 0.0, 1.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.750595215, 0.766442692, 0.604003402, 0.744829032) * s) - gp4;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -2, -1));
						c1 |= v.x << 7u;
						c1 |= v.y << 9u;
						c1 |= v.z << 10u;
						c1 |= v.w << 12u;
					}
					{
						vec4 q = clamp(floor(gp5 * (vec4(1.39455058, 1.35210797, 1.62807946, 1.54074582) * iv) + 0.0009765625), vec4(-1.0, -1.0, -1.0, -1.0), vec4(0.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.717076896, 0.739585909, 0.614220634, 0.649036321) * s) - gp5;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -1, -1));
						c1 |= v.x << 13u;
						c1 |= v.y << 14u;
						c1 |= v.z << 15u;
						c1 |= v.w << 16u;
					}
					{
						vec4 q = clamp(floor(gp6 * (vec4(1.35878615, 1.62479133, 1.60677993, 1.53768267) * iv) + 0.0009765625), vec4(-1.0, -1.0, -1.0, -1.0), vec4(0.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.73595098, 0.615463648, 0.622362766, 0.650329239) * s) - gp6;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -1, -1));
						c1 |= v.x << 17u;
						c1 |= v.y << 18u;
						c1 |= v.z << 19u;
						c1 |= v.w << 20u;
					}
					{
						vec4 q = clamp(floor(gp7 * (vec4(1.68871708, 1.30906828, 1.37438101, 1.54717781) * iv) + 0.0009765625), vec4(-2.0, -1.0, -1.0, -1.0), vec4(1.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.592165502, 0.763902094, 0.727600272, 0.64633812) * s) - gp7;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-2, -1, -1, -1));
						c1 |= v.x << 21u;
						c1 |= v.y << 23u;
						c1 |= v.z << 24u;
						c1 |= v.w << 25u;
					}
					{
						vec4 q = clamp(floor(gp8 * (vec4(1.50833318, 1.49064451, 1.51793102, 1.57105452) * iv) + 0.0009765625), vec4(-1.0, -1.0, -1.0, -1.0), vec4(0.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.5, 0.5)) * (vec4(0.662983495, 0.670850756, 0.658791464, 0.636515146) * s) - gp8;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, -1, -1));
						c1 |= v.x << 26u;
						c1 |= v.y << 27u;
						c1 |= v.z << 28u;
						c1 |= v.w << 29u;
					}
					{
						vec4 q = clamp(floor(gp9 * (vec4(1.61798035, 1.55031714, 0.0, 0.0) * iv) + 0.0009765625), vec4(-1.0, -1.0, 0.0, 0.0), vec4(0.0, 0.0, 0.0, 0.0));
						vec4 d = (q + vec4(0.5, 0.5, 0.0, 0.0)) * (vec4(0.618054477, 0.645029312, 0.0, 0.0) * s) - gp9;
						er += dot(d, d);
						uvec4 v = uvec4(ivec4(q) - ivec4(-1, -1, 0, 0));
						c1 |= v.x << 30u;
						c1 |= v.y << 31u;
					}
					if (er < be_p) {
						be_p = er;
						bi_p = e;
						wp0 = c0;
						wp1 = c1;
					}
				}
				float es = dot(gp0, gp0) + dot(gp1, gp1) + dot(gp2, gp2) + dot(gp3, gp3) + dot(gp4, gp4) + dot(gp5, gp5) + dot(gp6, gp6) + dot(gp7, gp7) + dot(gp8, gp8) + dot(gp9, gp9);
				if (es <= be_p * 1.1) {
					perr = es + nk_p;
					wph = 1u;
					wp0 = 1u;
					wp1 = 0u;
				} else {
					perr = be_p + nk_p;
					wph = 1u | (uint(bi_p + 1) << 1u);
				}
			}
			if (perr <= ierr) {
				w0 = wp0;
				w1 = wp1;
			}
		}
		}
		if (p == 0) {
			q0 = w0;
			q1 = w1;
		} else {
			q2 = w0;
			q3 = w1;
		}
	}
	o = uvec4(q0, q1, q2, q3);
}
`,
		decode: `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;

uniform usampler2D u_code;
uniform usampler2D u_ref;
out uvec4 o;
int pe16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? -3 : -3) : (e < 3 ? -2 : -1)) : (e < 6 ? (e < 5 ? -1 : 0) : (e < 7 ? 1 : 1))) : (e < 12 ? (e < 10 ? (e < 9 ? 2 : 3) : (e < 11 ? 3 : 4)) : (e < 14 ? (e < 13 ? 5 : 5) : (e < 15 ? 6 : 7))));
}
int me16(int e) {
	return (e < 8 ? (e < 4 ? (e < 2 ? (e < 1 ? 16384 : 26008) : (e < 3 ? 20643 : 16384)) : (e < 6 ? (e < 5 ? 26008 : 20643) : (e < 7 ? 16384 : 26008))) : (e < 12 ? (e < 10 ? (e < 9 ? 20643 : 16384) : (e < 11 ? 26008 : 20643)) : (e < 14 ? (e < 13 ? 16384 : 26008) : (e < 15 ? 20643 : 16384))));
}
int pe15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? -3 : (e < 2 ? -3 : -2)) : (e < 5 ? (e < 4 ? -1 : -1) : (e < 6 ? 0 : 1))) : (e < 11 ? (e < 9 ? (e < 8 ? 2 : 2) : (e < 10 ? 3 : 4)) : (e < 13 ? (e < 12 ? 4 : 5) : (e < 14 ? 6 : 7))));
}
int me15(int e) {
	return (e < 7 ? (e < 3 ? (e < 1 ? 16384 : (e < 2 ? 26881 : 22051)) : (e < 5 ? (e < 4 ? 18089 : 29679) : (e < 6 ? 24347 : 19972))) : (e < 11 ? (e < 9 ? (e < 8 ? 16384 : 26881) : (e < 10 ? 22051 : 18089)) : (e < 13 ? (e < 12 ? 29679 : 24347) : (e < 14 ? 19972 : 16384))));
}
void main() {
	ivec2 f = ivec2(gl_FragCoord.xy);
	uvec2 rw = texelFetch(u_ref, f, 0).xy;
	ivec4 rl = ivec4((uvec4(rw.x) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	ivec4 rh = ivec4((uvec4(rw.y) >> uvec4(0u, 8u, 16u, 24u)) & 255u);
	ivec4 pix;
	ivec4 pix2;
	int y;
	int bi;
	ivec2 ct;
	bool vp = false;
	if (f.y < 1088) {
		ct = ivec2(f.x, f.y >> 3);
		bi = ct.y * 240 + ct.x;
		y = f.y & 7;
	} else {
		vp = f.y >= 1360;
		int cy = (f.y - (vp ? 1360 : 1088)) * 2 + (f.x >= 120 ? 1 : 0);
		int ar = (cy >> 3) * 120 + f.x % 120;
		ct = ivec2(ar % 240, 136 + ar / 240);
		bi = 32640 + ar;
		y = cy & 7;
	}
	uvec4 c = texelFetch(u_code, ct, 0);
	int yy = y < 4 ? y : 7 - y;
	int sg = y < 4 ? 1 : -1;
	int h0 = int(yy == 0), h1 = int(yy == 1), h2 = int(yy == 2), h3 = int(yy == 3);
	int cy0 = 1448 * h0 + 1448 * h1 + 1448 * h2 + 1448 * h3;
	int cy1 = sg * (2009 * h0 + 1703 * h1 + 1138 * h2 + 400 * h3);
	int cy2 = 1892 * h0 + 784 * h1 + -784 * h2 + -1892 * h3;
	int cy3 = sg * (1703 * h0 + -400 * h1 + -2009 * h2 + -1138 * h3);
	int cy4 = 1448 * h0 + -1448 * h1 + -1448 * h2 + 1448 * h3;
	int cy5 = sg * (1138 * h0 + -2009 * h1 + 400 * h2 + 1703 * h3);
	int cy6 = 784 * h0 + -1892 * h1 + 1892 * h2 + -784 * h3;
	int cy7 = sg * (400 * h0 + -1138 * h1 + 1703 * h2 + -2009 * h3);
	if (f.y < 1088) {
		uint w0 = c.x;
		uint w1 = c.y;
		uint w2 = c.z;
		uint w3 = c.w;
		int t0 = 0, t1 = 0, t2 = 0, t3 = 0, t4 = 0, t5 = 0, t6 = 0, t7 = 0;
		bool inter = (w0 & 1u) != 0u;
		if (!inter) {
			int pe = pe16(int(((w0 >> 1u) & 15u)));
			uint me = uint(me16(int(((w0 >> 1u) & 15u))));
			uint sh18 = uint(18 - pe);
			uint rn18 = 1u << (sh18 - 1u);
			uint sh19 = uint(19 - pe);
			uint rn19 = 1u << (sh19 - 1u);
			t1 += (((int(((w0 >> 14u) & 63u)) * 2 + (-64)) * int((18577u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t0 += (((int(((w0 >> 20u) & 63u)) * 2 + (-64)) * int((18584u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t0 += (((int(((w0 >> 26u) & 31u)) * 2 + (-32)) * int((17787u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t1 += (((int((((w0 >> 31u) | (w1 << 1u)) & 31u)) * 2 + (-32)) * int((30819u * me + rn19) >> sh19) + 64) >> 7) * cy1;
			t2 += (((int(((w1 >> 4u) & 31u)) * 2 + (-32)) * int((16625u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t3 += (((int(((w1 >> 9u) & 15u)) * 2 + (-16)) * int((17056u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t2 += (((int(((w1 >> 13u) & 15u)) * 2 + (-16)) * int((16401u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t1 += (((int(((w1 >> 17u) & 15u)) * 2 + (-16)) * int((17941u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t0 += (((int(((w1 >> 21u) & 15u)) * 2 + (-16)) * int((19650u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t0 += (((int(((w1 >> 25u) & 15u)) * 2 + (-16)) * int((28250u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t1 += (((int((((w1 >> 29u) | (w2 << 3u)) & 15u)) * 2 + (-16)) * int((26040u * me + rn19) >> sh19) + 64) >> 7) * cy3;
			t2 += (((int(((w2 >> 1u) & 7u)) * 2 + (-8)) * int((20211u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t3 += (((int(((w2 >> 4u) & 7u)) * 2 + (-8)) * int((17578u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t4 += (((int(((w2 >> 7u) & 7u)) * 2 + (-8)) * int((19326u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t5 += (((int(((w2 >> 10u) & 7u)) * 2 + (-8)) * int((26919u * me + rn19) >> sh19) + 64) >> 7) * cy0;
			t4 += (((int(((w2 >> 13u) & 7u)) * 2 + (-8)) * int((25019u * me + rn19) >> sh19) + 64) >> 7) * cy1;
			t3 += (((int(((w2 >> 16u) & 7u)) * 2 + (-8)) * int((28740u * me + rn19) >> sh19) + 64) >> 7) * cy2;
			t2 += (((int(((w2 >> 19u) & 7u)) * 2 + (-8)) * int((31003u * me + rn19) >> sh19) + 64) >> 7) * cy3;
			t1 += (((int(((w2 >> 22u) & 7u)) * 2 + (-8)) * int((30710u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t0 += (((int(((w2 >> 25u) & 7u)) * 2 + (-8)) * int((31277u * me + rn19) >> sh19) + 64) >> 7) * cy5;
			t0 += (((int(((w2 >> 28u) & 3u)) * 2 + (-3)) * int((16497u * me + rn18) >> sh18) + 64) >> 7) * cy6;
			t1 += (((int(((w2 >> 30u) & 3u)) * 2 + (-3)) * int((16728u * me + rn18) >> sh18) + 64) >> 7) * cy5;
			t2 += (((int(((w3 >> 0u) & 7u)) * 2 + (-8)) * int((23518u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t3 += (((int(((w3 >> 3u) & 3u)) * 2 + (-3)) * int((17053u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t4 += (((int(((w3 >> 5u) & 3u)) * 2 + (-3)) * int((31112u * me + rn19) >> sh19) + 64) >> 7) * cy2;
			t5 += (((int(((w3 >> 7u) & 3u)) * 2 + (-3)) * int((26341u * me + rn19) >> sh19) + 64) >> 7) * cy1;
			t6 += (((int(((w3 >> 9u) & 3u)) * 2 + (-3)) * int((29584u * me + rn19) >> sh19) + 64) >> 7) * cy0;
			t7 += (((int(((w3 >> 11u) & 3u)) * 2 + (-3)) * int((23024u * me + rn19) >> sh19) + 64) >> 7) * cy0;
			t6 += (((int(((w3 >> 13u) & 1u)) * 2 + (-1)) * int((24597u * me + rn19) >> sh19) + 64) >> 7) * cy1;
			t5 += (((int(((w3 >> 14u) & 3u)) * 2 + (-3)) * int((22386u * me + rn19) >> sh19) + 64) >> 7) * cy2;
			t4 += (((int(((w3 >> 16u) & 3u)) * 2 + (-3)) * int((26048u * me + rn19) >> sh19) + 64) >> 7) * cy3;
			t3 += (((int(((w3 >> 18u) & 3u)) * 2 + (-3)) * int((27337u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t2 += (((int(((w3 >> 20u) & 3u)) * 2 + (-3)) * int((26284u * me + rn19) >> sh19) + 64) >> 7) * cy5;
			t1 += (((int(((w3 >> 22u) & 3u)) * 2 + (-3)) * int((24398u * me + rn19) >> sh19) + 64) >> 7) * cy6;
			t0 += (((int(((w3 >> 24u) & 3u)) * 2 + (-3)) * int((22707u * me + rn19) >> sh19) + 64) >> 7) * cy7;
			t2 += (((int(((w3 >> 26u) & 1u)) * 2 + (-1)) * int((25443u * me + rn19) >> sh19) + 64) >> 7) * cy6;
			t3 += (((int(((w3 >> 27u) & 1u)) * 2 + (-1)) * int((27825u * me + rn19) >> sh19) + 64) >> 7) * cy5;
			t4 += (((int(((w3 >> 28u) & 3u)) * 2 + (-3)) * int((21756u * me + rn19) >> sh19) + 64) >> 7) * cy4;
			t5 += (((int(((w3 >> 30u) & 1u)) * 2 + (-1)) * int((25245u * me + rn19) >> sh19) + 64) >> 7) * cy3;
			t4 += (((int(((w3 >> 31u) & 1u)) * 2 + (-1)) * int((23042u * me + rn19) >> sh19) + 64) >> 7) * cy5;
			t0 += (128 * int(((w0 >> 5u) & 511u)) + 64) * cy0;
		} else {
			int ef = int(((w0 >> 1u) & 15u));
			if (ef != 0) {
				int pe = pe15(ef - 1);
				uint me = uint(me15(ef - 1));
				uint sh17 = uint(17 - pe);
				uint rn17 = 1u << (sh17 - 1u);
				uint sh18 = uint(18 - pe);
				uint rn18 = 1u << (sh18 - 1u);
				uint sh19 = uint(19 - pe);
				uint rn19 = 1u << (sh19 - 1u);
				t0 += (((int(((w0 >> 5u) & 31u)) * 2 + (-32)) * int((18534u * me + rn17) >> sh17) + 64) >> 7) * cy0;
				t1 += (((int(((w0 >> 10u) & 15u)) * 2 + (-16)) * int((29709u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t0 += (((int(((w0 >> 14u) & 15u)) * 2 + (-16)) * int((26181u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t0 += (((int(((w0 >> 18u) & 7u)) * 2 + (-8)) * int((28086u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t1 += (((int(((w0 >> 21u) & 7u)) * 2 + (-8)) * int((25727u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t2 += (((int(((w0 >> 24u) & 7u)) * 2 + (-8)) * int((28757u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t3 += (((int(((w0 >> 27u) & 7u)) * 2 + (-8)) * int((21414u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t2 += (((int((((w0 >> 30u) | (w1 << 2u)) & 7u)) * 2 + (-8)) * int((19696u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t1 += (((int(((w1 >> 1u) & 7u)) * 2 + (-8)) * int((20703u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t0 += (((int(((w1 >> 4u) & 7u)) * 2 + (-8)) * int((22284u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t0 += (((int(((w1 >> 7u) & 3u)) * 2 + (-3)) * int((25067u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t1 += (((int(((w1 >> 9u) & 3u)) * 2 + (-3)) * int((23583u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t2 += (((int(((w1 >> 11u) & 7u)) * 2 + (-8)) * int((18223u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t3 += (((int(((w1 >> 14u) & 3u)) * 2 + (-3)) * int((24807u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t4 += (((int(((w1 >> 16u) & 7u)) * 2 + (-8)) * int((18351u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t5 += (((int(((w1 >> 19u) & 3u)) * 2 + (-3)) * int((20582u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t4 += (((int(((w1 >> 21u) & 3u)) * 2 + (-3)) * int((19198u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t3 += (((int(((w1 >> 23u) & 3u)) * 2 + (-3)) * int((20741u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t2 += (((int(((w1 >> 25u) & 3u)) * 2 + (-3)) * int((21459u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t1 += (((int(((w1 >> 27u) & 3u)) * 2 + (-3)) * int((21244u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t0 += (((int(((w1 >> 29u) & 3u)) * 2 + (-3)) * int((21714u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t0 += (((int((((w1 >> 31u) | (w2 << 1u)) & 3u)) * 2 + (-3)) * int((22372u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t1 += (((int(((w2 >> 1u) & 3u)) * 2 + (-3)) * int((22173u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t2 += (((int(((w2 >> 3u) & 3u)) * 2 + (-3)) * int((16740u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t3 += (((int(((w2 >> 5u) & 3u)) * 2 + (-3)) * int((22312u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t4 += (((int(((w2 >> 7u) & 3u)) * 2 + (-3)) * int((21134u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t5 += (((int(((w2 >> 9u) & 3u)) * 2 + (-3)) * int((19002u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t6 += (((int(((w2 >> 11u) & 3u)) * 2 + (-3)) * int((21242u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t7 += (((int(((w2 >> 13u) & 3u)) * 2 + (-3)) * int((17158u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t6 += (((int(((w2 >> 15u) & 3u)) * 2 + (-3)) * int((18877u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t5 += (((int(((w2 >> 17u) & 3u)) * 2 + (-3)) * int((32350u * me + rn19) >> sh19) + 64) >> 7) * cy2;
				t4 += (((int(((w2 >> 19u) & 3u)) * 2 + (-3)) * int((17860u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t3 += (((int(((w2 >> 21u) & 3u)) * 2 + (-3)) * int((18069u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t2 += (((int(((w2 >> 23u) & 3u)) * 2 + (-3)) * int((17241u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t1 += (((int(((w2 >> 25u) & 3u)) * 2 + (-3)) * int((16718u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t0 += (((int(((w2 >> 27u) & 3u)) * 2 + (-3)) * int((31598u * me + rn19) >> sh19) + 64) >> 7) * cy7;
				t1 += (((int(((w2 >> 29u) & 3u)) * 2 + (-3)) * int((16586u * me + rn18) >> sh18) + 64) >> 7) * cy7;
				t2 += (((int((((w2 >> 31u) | (w3 << 1u)) & 3u)) * 2 + (-3)) * int((18403u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t3 += (((int(((w3 >> 1u) & 3u)) * 2 + (-3)) * int((19948u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t4 += (((int(((w3 >> 3u) & 1u)) * 2 + (-1)) * int((19665u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t5 += (((int(((w3 >> 4u) & 3u)) * 2 + (-3)) * int((18911u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t6 += (((int(((w3 >> 6u) & 3u)) * 2 + (-3)) * int((19866u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t7 += (((int(((w3 >> 8u) & 3u)) * 2 + (-3)) * int((16472u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t7 += (((int(((w3 >> 10u) & 1u)) * 2 + (-1)) * int((18716u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t6 += (((int(((w3 >> 11u) & 3u)) * 2 + (-3)) * int((17535u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t5 += (((int(((w3 >> 13u) & 3u)) * 2 + (-3)) * int((20383u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t4 += (((int(((w3 >> 15u) & 3u)) * 2 + (-3)) * int((16801u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t3 += (((int(((w3 >> 17u) & 3u)) * 2 + (-3)) * int((19203u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t2 += (((int(((w3 >> 19u) & 3u)) * 2 + (-3)) * int((17032u * me + rn18) >> sh18) + 64) >> 7) * cy7;
				t3 += (((int(((w3 >> 21u) & 1u)) * 2 + (-1)) * int((18821u * me + rn18) >> sh18) + 64) >> 7) * cy7;
				t4 += (((int(((w3 >> 22u) & 3u)) * 2 + (-3)) * int((16592u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t5 += (((int(((w3 >> 24u) & 3u)) * 2 + (-3)) * int((17175u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t6 += (((int(((w3 >> 26u) & 3u)) * 2 + (-3)) * int((31380u * me + rn19) >> sh19) + 64) >> 7) * cy4;
				t7 += (((int(((w3 >> 28u) & 1u)) * 2 + (-1)) * int((17090u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t6 += (((int(((w3 >> 29u) & 1u)) * 2 + (-1)) * int((18091u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t5 += (((int(((w3 >> 30u) & 1u)) * 2 + (-1)) * int((18420u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t4 += (((int(((w3 >> 31u) & 1u)) * 2 + (-1)) * int((16989u * me + rn18) >> sh18) + 64) >> 7) * cy7;
			}
		}
		int q0 = clamp((t0 + 2048) >> 12, -65536, 65535);
		int q1 = clamp((t1 + 2048) >> 12, -65536, 65535);
		int q2 = clamp((t2 + 2048) >> 12, -65536, 65535);
		int q3 = clamp((t3 + 2048) >> 12, -65536, 65535);
		int q4 = clamp((t4 + 2048) >> 12, -65536, 65535);
		int q5 = clamp((t5 + 2048) >> 12, -65536, 65535);
		int q6 = clamp((t6 + 2048) >> 12, -65536, 65535);
		int q7 = clamp((t7 + 2048) >> 12, -65536, 65535);
		int ev0 = q0 * 2896 + q2 * 3784 + q4 * 2896 + q6 * 1567;
		int od0 = q1 * 4017 + q3 * 3406 + q5 * 2276 + q7 * 799;
		int ev1 = q0 * 2896 + q2 * 1567 + q4 * -2896 + q6 * -3784;
		int od1 = q1 * 3406 + q3 * -799 + q5 * -4017 + q7 * -2276;
		int ev2 = q0 * 2896 + q2 * -1567 + q4 * -2896 + q6 * 3784;
		int od2 = q1 * 2276 + q3 * -4017 + q5 * 799 + q7 * 3406;
		int ev3 = q0 * 2896 + q2 * -3784 + q4 * 2896 + q6 * -1567;
		int od3 = q1 * 799 + q3 * -2276 + q5 * 3406 + q7 * -4017;
		ivec4 vl = (ivec4(ev0 + od0, ev1 + od1, ev2 + od2, ev3 + od3) + 131072) >> 18;
		ivec4 vh = (ivec4(ev3 - od3, ev2 - od2, ev1 - od1, ev0 - od0) + 131072) >> 18;
		pix = clamp(vl + (inter ? rl : ivec4(0)), 0, 255);
		pix2 = clamp(vh + (inter ? rh : ivec4(0)), 0, 255);
	} else {
		uint w0 = vp ? c.z : c.x;
		uint w1 = vp ? c.w : c.y;
		int t0 = 0, t1 = 0, t2 = 0, t3 = 0, t4 = 0, t5 = 0, t6 = 0, t7 = 0;
		bool inter = (w0 & 1u) != 0u;
		if (!inter) {
			int pe = pe16(int(((w0 >> 1u) & 15u)));
			uint me = uint(me16(int(((w0 >> 1u) & 15u))));
			uint sh17 = uint(17 - pe);
			uint rn17 = 1u << (sh17 - 1u);
			uint sh18 = uint(18 - pe);
			uint rn18 = 1u << (sh18 - 1u);
			t1 += (((int(((w0 >> 13u) & 15u)) * 2 + (-16)) * int((19319u * me + rn17) >> sh17) + 64) >> 7) * cy0;
			t0 += (((int(((w0 >> 17u) & 15u)) * 2 + (-16)) * int((19796u * me + rn17) >> sh17) + 64) >> 7) * cy1;
			t0 += (((int(((w0 >> 21u) & 7u)) * 2 + (-8)) * int((17441u * me + rn17) >> sh17) + 64) >> 7) * cy2;
			t1 += (((int(((w0 >> 24u) & 7u)) * 2 + (-8)) * int((31894u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t2 += (((int(((w0 >> 27u) & 7u)) * 2 + (-8)) * int((17535u * me + rn17) >> sh17) + 64) >> 7) * cy0;
			t3 += (((int((((w0 >> 30u) | (w1 << 2u)) & 7u)) * 2 + (-8)) * int((22884u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t2 += (((int(((w1 >> 1u) & 7u)) * 2 + (-8)) * int((21033u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t1 += (((int(((w1 >> 4u) & 7u)) * 2 + (-8)) * int((21311u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t0 += (((int(((w1 >> 7u) & 7u)) * 2 + (-8)) * int((23049u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t0 += (((int(((w1 >> 10u) & 3u)) * 2 + (-3)) * int((26677u * me + rn18) >> sh18) + 64) >> 7) * cy4;
			t1 += (((int(((w1 >> 12u) & 3u)) * 2 + (-3)) * int((22921u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t2 += (((int(((w1 >> 14u) & 3u)) * 2 + (-3)) * int((23295u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t3 += (((int(((w1 >> 16u) & 3u)) * 2 + (-3)) * int((22498u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t4 += (((int(((w1 >> 18u) & 3u)) * 2 + (-3)) * int((27038u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t5 += (((int(((w1 >> 20u) & 3u)) * 2 + (-3)) * int((20057u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t4 += (((int(((w1 >> 22u) & 1u)) * 2 + (-1)) * int((23858u * me + rn18) >> sh18) + 64) >> 7) * cy1;
			t3 += (((int(((w1 >> 23u) & 1u)) * 2 + (-1)) * int((23607u * me + rn18) >> sh18) + 64) >> 7) * cy2;
			t2 += (((int(((w1 >> 24u) & 1u)) * 2 + (-1)) * int((23647u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t1 += (((int(((w1 >> 25u) & 1u)) * 2 + (-1)) * int((24624u * me + rn18) >> sh18) + 64) >> 7) * cy4;
			t0 += (((int(((w1 >> 26u) & 3u)) * 2 + (-3)) * int((20010u * me + rn18) >> sh18) + 64) >> 7) * cy5;
			t0 += (((int(((w1 >> 28u) & 1u)) * 2 + (-1)) * int((20935u * me + rn18) >> sh18) + 64) >> 7) * cy6;
			t2 += (((int(((w1 >> 29u) & 1u)) * 2 + (-1)) * int((19956u * me + rn18) >> sh18) + 64) >> 7) * cy4;
			t3 += (((int(((w1 >> 30u) & 1u)) * 2 + (-1)) * int((19880u * me + rn18) >> sh18) + 64) >> 7) * cy3;
			t6 += (((int(((w1 >> 31u) & 1u)) * 2 + (-1)) * int((21244u * me + rn18) >> sh18) + 64) >> 7) * cy0;
			t0 += (256 * int(((w0 >> 5u) & 255u)) + -32640) * cy0;
		} else {
			int ef = int(((w0 >> 1u) & 15u));
			if (ef != 0) {
				int pe = pe15(ef - 1);
				uint me = uint(me15(ef - 1));
				uint sh17 = uint(17 - pe);
				uint rn17 = 1u << (sh17 - 1u);
				uint sh18 = uint(18 - pe);
				uint rn18 = 1u << (sh18 - 1u);
				t0 += (((int(((w0 >> 5u) & 31u)) * 2 + (-32)) * int((32733u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t1 += (((int(((w0 >> 10u) & 15u)) * 2 + (-16)) * int((25047u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t0 += (((int(((w0 >> 14u) & 7u)) * 2 + (-8)) * int((16844u * me + rn17) >> sh17) + 64) >> 7) * cy1;
				t0 += (((int(((w0 >> 17u) & 7u)) * 2 + (-8)) * int((21785u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t1 += (((int(((w0 >> 20u) & 7u)) * 2 + (-8)) * int((21800u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t2 += (((int(((w0 >> 23u) & 7u)) * 2 + (-8)) * int((25602u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t3 += (((int(((w0 >> 26u) & 3u)) * 2 + (-3)) * int((26348u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t2 += (((int(((w0 >> 28u) & 3u)) * 2 + (-3)) * int((22497u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t1 += (((int(((w0 >> 30u) & 3u)) * 2 + (-3)) * int((21765u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t0 += (((int(((w1 >> 0u) & 3u)) * 2 + (-3)) * int((21518u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t0 += (((int(((w1 >> 2u) & 3u)) * 2 + (-3)) * int((19839u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t1 += (((int(((w1 >> 4u) & 1u)) * 2 + (-1)) * int((22886u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t2 += (((int(((w1 >> 5u) & 1u)) * 2 + (-1)) * int((24093u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t3 += (((int(((w1 >> 6u) & 1u)) * 2 + (-1)) * int((24573u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t4 += (((int(((w1 >> 7u) & 3u)) * 2 + (-3)) * int((24596u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t5 += (((int(((w1 >> 9u) & 1u)) * 2 + (-1)) * int((25115u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t4 += (((int(((w1 >> 10u) & 3u)) * 2 + (-3)) * int((19792u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t3 += (((int(((w1 >> 12u) & 1u)) * 2 + (-1)) * int((24407u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t2 += (((int(((w1 >> 13u) & 1u)) * 2 + (-1)) * int((23497u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t1 += (((int(((w1 >> 14u) & 1u)) * 2 + (-1)) * int((24235u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t0 += (((int(((w1 >> 15u) & 1u)) * 2 + (-1)) * int((20127u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t0 += (((int(((w1 >> 16u) & 1u)) * 2 + (-1)) * int((21268u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t1 += (((int(((w1 >> 17u) & 1u)) * 2 + (-1)) * int((24116u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t2 += (((int(((w1 >> 18u) & 1u)) * 2 + (-1)) * int((20168u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t3 += (((int(((w1 >> 19u) & 1u)) * 2 + (-1)) * int((20394u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t4 += (((int(((w1 >> 20u) & 1u)) * 2 + (-1)) * int((21310u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t5 += (((int(((w1 >> 21u) & 3u)) * 2 + (-3)) * int((19404u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t6 += (((int(((w1 >> 23u) & 1u)) * 2 + (-1)) * int((25032u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t7 += (((int(((w1 >> 24u) & 1u)) * 2 + (-1)) * int((23842u * me + rn18) >> sh18) + 64) >> 7) * cy0;
				t6 += (((int(((w1 >> 25u) & 1u)) * 2 + (-1)) * int((21179u * me + rn18) >> sh18) + 64) >> 7) * cy1;
				t5 += (((int(((w1 >> 26u) & 1u)) * 2 + (-1)) * int((21725u * me + rn18) >> sh18) + 64) >> 7) * cy2;
				t4 += (((int(((w1 >> 27u) & 1u)) * 2 + (-1)) * int((21982u * me + rn18) >> sh18) + 64) >> 7) * cy3;
				t3 += (((int(((w1 >> 28u) & 1u)) * 2 + (-1)) * int((21587u * me + rn18) >> sh18) + 64) >> 7) * cy4;
				t2 += (((int(((w1 >> 29u) & 1u)) * 2 + (-1)) * int((20857u * me + rn18) >> sh18) + 64) >> 7) * cy5;
				t1 += (((int(((w1 >> 30u) & 1u)) * 2 + (-1)) * int((20252u * me + rn18) >> sh18) + 64) >> 7) * cy6;
				t0 += (((int(((w1 >> 31u) & 1u)) * 2 + (-1)) * int((21136u * me + rn18) >> sh18) + 64) >> 7) * cy7;
			}
		}
		int q0 = clamp((t0 + 2048) >> 12, -65536, 65535);
		int q1 = clamp((t1 + 2048) >> 12, -65536, 65535);
		int q2 = clamp((t2 + 2048) >> 12, -65536, 65535);
		int q3 = clamp((t3 + 2048) >> 12, -65536, 65535);
		int q4 = clamp((t4 + 2048) >> 12, -65536, 65535);
		int q5 = clamp((t5 + 2048) >> 12, -65536, 65535);
		int q6 = clamp((t6 + 2048) >> 12, -65536, 65535);
		int q7 = clamp((t7 + 2048) >> 12, -65536, 65535);
		int ev0 = q0 * 2896 + q2 * 3784 + q4 * 2896 + q6 * 1567;
		int od0 = q1 * 4017 + q3 * 3406 + q5 * 2276 + q7 * 799;
		int ev1 = q0 * 2896 + q2 * 1567 + q4 * -2896 + q6 * -3784;
		int od1 = q1 * 3406 + q3 * -799 + q5 * -4017 + q7 * -2276;
		int ev2 = q0 * 2896 + q2 * -1567 + q4 * -2896 + q6 * 3784;
		int od2 = q1 * 2276 + q3 * -4017 + q5 * 799 + q7 * 3406;
		int ev3 = q0 * 2896 + q2 * -3784 + q4 * 2896 + q6 * -1567;
		int od3 = q1 * 799 + q3 * -2276 + q5 * 3406 + q7 * -4017;
		ivec4 vl = (ivec4(ev0 + od0, ev1 + od1, ev2 + od2, ev3 + od3) + 131072) >> 18;
		ivec4 vh = (ivec4(ev3 - od3, ev2 - od2, ev1 - od1, ev0 - od0) + 131072) >> 18;
		pix = clamp(vl + (inter ? rl : ivec4(128)), 0, 255);
		pix2 = clamp(vh + (inter ? rh : ivec4(128)), 0, 255);
	}
	uvec4 a = uvec4(pix);
	uvec4 b = uvec4(pix2);
	o = uvec4(a.x | (a.y << 8u) | (a.z << 16u) | (a.w << 24u), b.x | (b.y << 8u) | (b.z << 16u) | (b.w << 24u), 0u, 0u);
}
`,
	},
};
