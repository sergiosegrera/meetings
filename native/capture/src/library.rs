use std::path::Path;

pub use libloading::Library;

/// Loads a library that `bun run setup` installed, with those it needs from its own folder.
#[cfg(windows)]
pub unsafe fn load(path: &Path) -> Result<Library, libloading::Error> {
    use libloading::os::windows::{LOAD_WITH_ALTERED_SEARCH_PATH, Library};
    unsafe { Library::load_with_flags(path, LOAD_WITH_ALTERED_SEARCH_PATH).map(Into::into) }
}

#[cfg(not(windows))]
pub unsafe fn load(path: &Path) -> Result<Library, libloading::Error> {
    unsafe { Library::new(path) }
}
