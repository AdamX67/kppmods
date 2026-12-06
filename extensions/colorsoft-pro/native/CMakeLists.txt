add_library(kppmods-colorsoft-pro SHARED colorsoft_vivid.cpp)
set_target_properties(kppmods-colorsoft-pro PROPERTIES
    CXX_STANDARD 17
    CXX_STANDARD_REQUIRED ON
    CXX_EXTENSIONS OFF
    LIBRARY_OUTPUT_DIRECTORY "${KPPMODS_NATIVE_OUTPUT}/modules")
target_link_libraries(kppmods-colorsoft-pro PRIVATE kppmods-build dl)
