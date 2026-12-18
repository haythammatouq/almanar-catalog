import * as THREE from "three";

/**
 * The Khronos neutral curve without its toe. The stock one takes up to 0.04 off every channel, which turns a dark
 * paint (moss, navy, rust) darker and louder than its swatch; here a colour below the highlights is left as it is.
 */
const CURVE = `vec3 CustomToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < 0.76 ) return color;
	float top = 1.0 - 0.0576 / ( peak - 0.52 );
	color *= top / peak;
	return mix( color, vec3( top ), 1.0 - 1.0 / ( 0.15 * ( peak - top ) + 1.0 ) );
}`;

export function paintTone(renderer: THREE.WebGLRenderer) {
  const c = THREE.ShaderChunk as unknown as Record<string, string>;
  c.tonemapping_pars_fragment = c.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }", CURVE);
  renderer.toneMapping = THREE.CustomToneMapping;
}
