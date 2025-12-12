use wasm_bindgen::prelude::*;
use serde::{Deserialize, Serialize};
use serde_wasm_bindgen::{from_value, to_value};

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = console)]
    fn log(s: &str);
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct Obstacle {
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    #[serde(default)]
    pub r#type: String,
}

#[derive(Serialize, Deserialize, Debug)]
pub struct WorldResult {
    pub x: f32,
    pub y: f32,
    pub vy: f32,
    pub on_ground: bool,
    pub collided: bool,
    pub alive: bool,
}

fn rects_intersect(ax: f32, ay: f32, aw: f32, ah: f32, bx: f32, by: f32, bw: f32, bh: f32) -> bool {
    !(ax + aw <= bx || ax >= bx + bw || ay + ah <= by || ay >= by + bh)
}

#[wasm_bindgen]
pub fn update_player(
    px: f32,
    py: f32,
    vy: f32,
    width: f32,
    height: f32,
    do_jump: bool,
    dt: f32,
    gravity: f32,
    jump_impulse: f32,
    obstacles_js: JsValue,
) -> Result<JsValue, JsValue> {
    // Deserialize obstacles
    let obstacles: Vec<Obstacle> = from_value(obstacles_js)?;
    let mut x = px;
    let mut y = py;
    let mut v = vy;
    let mut on_ground = false;
    let mut collided = false;
    let mut alive = true;

    // small epsilon to test on-ground contact
    let epsilon = 0.5_f32;
    for ob in &obstacles {
        if rects_intersect(x, y + epsilon, width, height, ob.x, ob.y, ob.w, ob.h) {
            on_ground = true;
            break;
        }
    }

    if do_jump && on_ground {
        v = -jump_impulse;
        on_ground = false;
    }

    // integrate
    v += gravity * dt;
    y += v * dt;

    // check collisions and simple resolution (vertical only)
    for ob in &obstacles {
        if rects_intersect(x, y, width, height, ob.x, ob.y, ob.w, ob.h) {
            // compute previous bottom to see where we collided from
            let prev_bottom = y - v * dt + height;
            let ob_top = ob.y;
            let ob_bottom = ob.y + ob.h;
            if prev_bottom <= ob_top + 0.1 {
                // landed on top
                y = ob_top - height;
                v = 0.0;
                on_ground = true;
                collided = true;
            } else if (y) >= ob_bottom - 0.1 {
                // hit from below
                y = ob_bottom;
                v = 0.0;
                collided = true;
            } else {
                // side collision => treat as death
                collided = true;
                alive = false;
            }
        }
    }

    let res = WorldResult { x, y, vy: v, on_ground, collided, alive };
    Ok(to_value(&res)?)
}

#[wasm_bindgen]
pub fn generate_level_preset(kind: &str) -> Result<JsValue, JsValue> {
    let mut obstacles: Vec<Obstacle> = Vec::new();
    if kind == "Beginner" {
        let mut x = 500.0;
        for _ in 0..60 {
            if js_sys::Math::random() < 0.28 {
                obstacles.push(Obstacle { x, y: 520.0 - 120.0, w: 60.0 + (js_sys::Math::random() as f32) * 40.0, h: 12.0, r#type: "platform".into() });
                x += 80.0 + (js_sys::Math::random() as f32) * 120.0;
            } else {
                obstacles.push(Obstacle { x, y: 520.0 - 80.0 - 40.0, w: 24.0 + (js_sys::Math::random() as f32) * 16.0, h: 40.0, r#type: "spike".into() });
                x += 160.0 + (js_sys::Math::random() as f32) * 80.0;
            }
        }
        let length = x + 600.0;
        Ok(to_value(&serde_json::json!({"length": length, "obstacles": obstacles}))?)
    } else if kind == "Madness" {
        let mut x = 400.0;
        for _ in 0..200 {
            let r = js_sys::Math::random() as f32;
            if r < 0.18 {
                let tall = 1 + ((js_sys::Math::random() * 3.0) as i32);
                obstacles.push(Obstacle { x, y: 520.0 - 80.0 - (40.0 + tall as f32 * 26.0), w: 26.0, h: 40.0 + tall as f32 * 26.0, r#type: "spikeTower".into() });
                x += 120.0 + (js_sys::Math::random() as f32) * 80.0;
            } else if r < 0.3 {
                let count = 3 + (js_sys::Math::random() * 3.0) as i32;
                for j in 0..count {
                    obstacles.push(Obstacle { x: x + j as f32 * 40.0, y: 520.0 - 80.0 - 40.0, w: 18.0, h: 40.0, r#type: "spike".into() });
                }
                x += count as f32 * 40.0 + 120.0;
            } else if r < 0.44 {
                obstacles.push(Obstacle { x, y: 520.0 - 120.0, w: 80.0 + (js_sys::Math::random() as f32) * 60.0, h: 12.0, r#type: "platform".into() });
                x += 80.0 + (js_sys::Math::random() as f32) * 80.0;
            } else {
                obstacles.push(Obstacle { x, y: 520.0 - 80.0 - 40.0, w: 26.0, h: 40.0, r#type: "spike".into() });
                x += 120.0 + (js_sys::Math::random() as f32) * 80.0;
            }
        }
        let length = x + 800.0;
        Ok(to_value(&serde_json::json!({"length": length, "obstacles": obstacles}))?)
    } else {
        let mut x = 500.0;
        for _ in 0..40 {
            obstacles.push(Obstacle { x, y: 520.0 - 80.0 - 40.0, w: 24.0, h: 40.0, r#type: "spike".into() });
            x += 180.0 + (js_sys::Math::random() as f32) * 80.0;
        }
        let length = x + 500.0;
        Ok(to_value(&serde_json::json!({"length": length, "obstacles": obstacles}))?)
    }
}