add_library(kppmods-colorsoft-pro SHARED colorsoft_vivid.cpp)
set_target_properties(kppmods-colorsoft-pro PROPERTIES
    CXX_STANDARD 17
    CXX_STANDARD_REQUIRED ON
    CXX_EXTENSIONS OFF
    LIBRARY_OUTPUT_DIRECTORY "${KPPMODS_NATIVE_OUTPUT}/modules")
target_link_libraries(kppmods-colorsoft-pro PRIVATE kppmods-build dl)

# 2026 Carafe UI enabler: only the kppmod entry point and the two interposed
# WeblabClient methods stay exported (everything else is kept internal so the
# preload never leaks libc++/zig symbols into KPPMainApp's C++ ABI).
add_library(kppmods-colorsoft-carafe SHARED colorsoft_carafe.cpp)
set_target_properties(kppmods-colorsoft-carafe PROPERTIES
    CXX_STANDARD 17
    CXX_STANDARD_REQUIRED ON
    CXX_EXTENSIONS OFF
    CXX_VISIBILITY_PRESET hidden
    VISIBILITY_INLINES_HIDDEN ON
    LIBRARY_OUTPUT_DIRECTORY "${KPPMODS_NATIVE_OUTPUT}/modules")
target_compile_options(kppmods-colorsoft-carafe PRIVATE -fno-aligned-new)
target_link_options(kppmods-colorsoft-carafe PRIVATE
    "-Wl,--version-script=${CMAKE_CURRENT_SOURCE_DIR}/carafe.exports"
    "-nostdlib++")
target_link_libraries(kppmods-colorsoft-carafe PRIVATE kppmods-build dl)

# Post-ready `quickstepd` RAM flag shim: exports only the intercepted libc
# entry points listed in `qsd.exports`.
add_library(kppmods-colorsoft-qsd SHARED colorsoft_quickstepd.cpp)
set_target_properties(kppmods-colorsoft-qsd PROPERTIES
    CXX_STANDARD 17
    CXX_STANDARD_REQUIRED ON
    CXX_EXTENSIONS OFF
    CXX_VISIBILITY_PRESET hidden
    VISIBILITY_INLINES_HIDDEN ON
    LIBRARY_OUTPUT_DIRECTORY "${KPPMODS_NATIVE_OUTPUT}/modules")
target_compile_options(kppmods-colorsoft-qsd PRIVATE -fno-aligned-new)
target_link_options(kppmods-colorsoft-qsd PRIVATE
    "-Wl,--version-script=${CMAKE_CURRENT_SOURCE_DIR}/qsd.exports"
    "-nostdlib++")
target_link_libraries(kppmods-colorsoft-qsd PRIVATE kppmods-build dl)
