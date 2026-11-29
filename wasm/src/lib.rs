//! Optional WebAssembly internals for the site.
//!
//! The crate has no dependencies and exposes a plain C ABI, so it builds with
//! nothing more than `cargo build --target wasm32-unknown-unknown` (no
//! wasm-bindgen / wasm-pack). The TypeScript side lives in `src/lib/search.ts`
//! and carries a line-for-line fallback of [`fuzzy_score`], so the site works
//! identically when the `.wasm` file has not been built.

/// Scores how well `query` matches `text`. Zero means "no match".
///
/// The query is split on whitespace and every term must appear in `text` as a
/// case-insensitive subsequence. Matches at the start of a word and runs of
/// consecutive characters score higher, and a term that appears verbatim earns
/// a bonus on top.
///
/// Keep in sync with `fuzzyScoreJs` in `src/lib/search.ts`.
pub fn fuzzy_score(query: &str, text: &str) -> u32 {
    let text_lower = text.to_lowercase();
    let haystack: Vec<char> = text_lower.chars().collect();
    let query_lower = query.to_lowercase();

    let mut total = 0u32;
    let mut terms = 0usize;
    for term in query_lower.split_whitespace() {
        let needle: Vec<char> = term.chars().collect();
        let score = score_term(&needle, &haystack);
        if score == 0 {
            return 0;
        }
        total += score;
        if text_lower.contains(term) {
            total += 10;
        }
        terms += 1;
    }
    if terms == 0 {
        0
    } else {
        total
    }
}

fn score_term(needle: &[char], haystack: &[char]) -> u32 {
    let mut score = 0u32;
    let mut next = 0usize;
    let mut previous_match: Option<usize> = None;

    for (i, &ch) in haystack.iter().enumerate() {
        if next == needle.len() {
            break;
        }
        if ch != needle[next] {
            continue;
        }
        score += 1;
        if i == 0 || !haystack[i - 1].is_alphanumeric() {
            score += 8;
        }
        if i > 0 && previous_match == Some(i - 1) {
            score += 5;
        }
        previous_match = Some(i);
        next += 1;
    }

    if next == needle.len() {
        score
    } else {
        0
    }
}

// ---------------------------------------------------------------------------
// C ABI used from JavaScript
// ---------------------------------------------------------------------------

/// Allocates `len` bytes inside the module's linear memory.
#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let mut buf = Vec::<u8>::with_capacity(len.max(1));
    let ptr = buf.as_mut_ptr();
    core::mem::forget(buf);
    ptr
}

/// Frees a buffer previously returned by [`alloc`] with the same `len`.
///
/// # Safety
/// `ptr` must come from `alloc(len)` and must not be used afterwards.
#[no_mangle]
pub unsafe extern "C" fn dealloc(ptr: *mut u8, len: usize) {
    drop(Vec::from_raw_parts(ptr, 0, len.max(1)));
}

/// C ABI wrapper around [`fuzzy_score`]. Both arguments are UTF-8 buffers.
///
/// # Safety
/// Each pointer must reference `len` readable bytes.
#[no_mangle]
pub unsafe extern "C" fn fuzzy_score_utf8(
    query_ptr: *const u8,
    query_len: usize,
    text_ptr: *const u8,
    text_len: usize,
) -> u32 {
    let query = core::slice::from_raw_parts(query_ptr, query_len);
    let text = core::slice::from_raw_parts(text_ptr, text_len);
    match (core::str::from_utf8(query), core::str::from_utf8(text)) {
        (Ok(query), Ok(text)) => fuzzy_score(query, text),
        _ => 0,
    }
}

#[cfg(test)]
mod tests {
    use super::fuzzy_score;

    #[test]
    fn empty_query_matches_nothing() {
        assert_eq!(fuzzy_score("", "anything"), 0);
        assert_eq!(fuzzy_score("   ", "anything"), 0);
    }

    #[test]
    fn requires_every_term() {
        assert!(fuzzy_score("sql forge", "SQLForge: a query toolkit") > 0);
        assert_eq!(fuzzy_score("sql zebra", "SQLForge: a query toolkit"), 0);
    }

    #[test]
    fn prefers_word_starts_and_exact_terms() {
        let exact = fuzzy_score("rules", "Robert's Rules of Order");
        let scattered = fuzzy_score("rules", "regular ultra-long example string");
        assert!(exact > scattered);
    }

    #[test]
    fn matches_reference_values() {
        // Shared with tests/search.test.ts to keep the JS fallback in lockstep.
        assert_eq!(fuzzy_score("opt", "Optimus"), 31);
        assert_eq!(fuzzy_score("wo", "wellordered"), 10);
        assert_eq!(fuzzy_score("Été", "été à Paris"), 31);
    }
}
