#version 300 es
precision highp float;
precision highp int;

out vec4 outColor;

uniform vec2 uRes;
uniform float uTime;

#include "common.glsl"
#include "background.glsl"

void main() {
  vec4 bg = backgroundRgba(gl_FragCoord.xy);
  outColor = uTransparentPage ? vec4(bg.rgb * bg.a, bg.a) : vec4(mix(uPage, bg.rgb, bg.a), 1.0);
}
