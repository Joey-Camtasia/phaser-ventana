#define CLAY_IMPLEMENTATION
#define CLAY_DISABLE_SIMD
#define CLAY_AFTER_HORIZONTAL_SIZING measure_intrinsic_heights
static void measure_intrinsic_heights(void);
#include "clay.h"

#define EXPORT __attribute__((visibility("default")))
#define MAX_NODES 1024
#define MAX_TEXT_BYTES 32768
#define MAX_COMMANDS (MAX_NODES * 4)
#define GLYPH_WIDTH 8
#define GLYPH_HEIGHT 16

typedef struct {
    uint32_t id;
    uint32_t children;
    uint32_t flags;
    float width;
    float height;
    uint32_t padding;
    uint32_t gap;
    uint32_t rgba;
    uint32_t text_offset;
    uint32_t text_length;
    float radius;
} Node;

typedef struct {
    uint32_t type;
    uint32_t id;
    float x, y, width, height;
    uint32_t rgba;
    uint32_t text_offset;
    uint32_t text_length;
    float radius;
    uint32_t border;
} Command;

_Static_assert(sizeof(Node) == 44 && sizeof(Command) == 44, "Layout ABI");

static Node nodes[MAX_NODES];
static char text_bytes[MAX_TEXT_BYTES];
static char debug_text[MAX_TEXT_BYTES];
static Command commands[MAX_COMMANDS];
static union { uint64_t alignment; char bytes[2 * 1024 * 1024]; } arena;
static bool initialized;
static uint32_t error;
static uint32_t intrinsic_nodes[MAX_NODES];
static uint32_t intrinsic_count;

__attribute__((import_module("ventana"), import_name("measure_height")))
extern float measure_height(uint32_t index, float width);

static void measure_intrinsic_heights(void) {
    for (uint32_t i = 0; i < intrinsic_count; i++) {
        uint32_t index = intrinsic_nodes[i];
        Clay_LayoutElementHashMapItem *item = Clay__GetHashMapItem(nodes[index].id);
        if (item == &Clay_LayoutElementHashMapItem_DEFAULT || !item->layoutElement) continue;
        Clay_LayoutElement *element = item->layoutElement;
        float height = measure_height(index, element->dimensions.width);
        element->dimensions.height = height;
        element->minDimensions.height = height;
        element->layoutConfig->sizing.height = CLAY_SIZING_FIXED(height);
    }
}

static void on_error(Clay_ErrorData data) {
    error = (uint32_t)data.errorType + 1;
}

static Clay_Dimensions measure_text(Clay_StringSlice text, Clay_TextElementConfig *config, void *user_data) {
    (void)config;
    (void)user_data;
    int32_t length = 0;
    for (int32_t index = 0; index < text.length; index++) {
        length += (((uint8_t)text.chars[index] & 0xc0) != 0x80);
    }
    return (Clay_Dimensions){ length * GLYPH_WIDTH, GLYPH_HEIGHT };
}

static Clay_Color color(uint32_t rgba) {
    return (Clay_Color){rgba >> 24, (rgba >> 16) & 255, (rgba >> 8) & 255, rgba & 255};
}

static uint32_t pack_color(Clay_Color color) {
    return (uint32_t)color.r << 24 | (uint32_t)color.g << 16 | (uint32_t)color.b << 8 | (uint32_t)color.a;
}

static Clay_SizingAxis sizing(float value) {
    if (value >= 0) return CLAY_SIZING_FIXED(value);
    if (value == -1) return CLAY_SIZING_GROW(0);
    return CLAY_SIZING_FIT(0);
}

static uint32_t declare(uint32_t index, float scroll) {
    Node *node = &nodes[index];
    Clay_ElementId id = { .id = node->id };
    if (node->flags & 1) {
        CLAY_TEXT(((Clay_String){.length = (int32_t)node->text_length, .chars = text_bytes + node->text_offset}),
            CLAY_TEXT_CONFIG({ .textColor = color(node->rgba), .fontSize = GLYPH_HEIGHT, .lineHeight = GLYPH_HEIGHT }));
        return index + 1;
    }
    if (node->text_length) {
        id.stringId = (Clay_String){ .length = (int32_t)node->text_length, .chars = text_bytes + node->text_offset };
    }
    if (node->flags & 8) intrinsic_nodes[intrinsic_count++] = index;

    Clay_Padding padding = CLAY_PADDING_ALL(node->padding);
    Clay_ElementDeclaration declaration = {
        .id = id,
        .cornerRadius = CLAY_CORNER_RADIUS(node->radius),
        .layout = {
            .sizing = { sizing(node->width), sizing(node->height) },
            .padding = padding,
            .childGap = node->gap,
            .layoutDirection = (node->flags & 2) ? CLAY_LEFT_TO_RIGHT : CLAY_TOP_TO_BOTTOM,
        },
        .backgroundColor = color(node->rgba),
        .clip = { .horizontal = false, .vertical = (node->flags & 4) != 0,
                  .childOffset = { 0, (node->flags & 4) ? -scroll : 0 } },
    };
    index++;
    CLAY(declaration) {
        for (uint32_t child = 0; child < node->children; child++) index = declare(index, scroll);
    }
    return index;
}

EXPORT uint32_t layout_abi(void) { return 3; }
EXPORT Node *layout_nodes(void) { return nodes; }
EXPORT char *layout_text(void) { return text_bytes; }
EXPORT char *layout_debug_text(void) { return debug_text; }
EXPORT bool layout_debug_enabled(void) { return Clay_IsDebugModeEnabled(); }
EXPORT Command *layout_commands(void) { return commands; }

EXPORT int32_t layout_run(uint32_t count, float width, float height, float scroll, uint32_t inspector_width, float pointer_x, float pointer_y, bool pressed, float wheel) {
    if (count == 0 || count > MAX_NODES) return -1;
    if (!initialized) {
        Clay_SetMaxElementCount(MAX_NODES + 64);
        Clay_SetMaxMeasureTextCacheWordCount(8192);
        uint32_t arena_size = Clay_MinMemorySize();
        if (arena_size > sizeof(arena.bytes)) return -2;
        Clay_Initialize(Clay_CreateArenaWithCapacityAndMemory(arena_size, arena.bytes), (Clay_Dimensions){width, height},
            (Clay_ErrorHandler){ .errorHandlerFunction = on_error });
        Clay_SetMeasureTextFunction(measure_text, NULL);
        initialized = true;
    }
    error = 0;
    intrinsic_count = 0;
    Clay_SetLayoutDimensions((Clay_Dimensions){width, height});
    Clay_SetDebugModeEnabled(inspector_width > 0);
    if (inspector_width > 0) {
        Clay__debugViewWidth = inspector_width;
        Clay_SetPointerState((Clay_Vector2){pointer_x, pointer_y}, pressed);
        Clay_UpdateScrollContainers(false, (Clay_Vector2){0, wheel}, 0.016f);
    }
    Clay_BeginLayout();
    declare(0, scroll);
    Clay_RenderCommandArray result = Clay_EndLayout();
    if (error) return -(int32_t)(10 + error);
    if (result.length > MAX_COMMANDS) return -3;
    uint32_t debug_length = 0;
    for (int32_t index = 0; index < result.length; index++) {
        const Clay_RenderCommand *source = &result.internalArray[index];
        const Clay_BoundingBox bounds = source->boundingBox;
        Command command = { .type = source->commandType, .id = source->id, .x = bounds.x, .y = bounds.y, .width = bounds.width, .height = bounds.height };
        if (source->commandType == CLAY_RENDER_COMMAND_TYPE_TEXT) {
            Clay_TextRenderData text = source->renderData.text;
            command.rgba = pack_color(text.textColor);
            command.text_length = (uint32_t)text.stringContents.length;
            if (inspector_width > 0) {
                if (command.text_length > MAX_TEXT_BYTES - debug_length) return -4;
                command.text_offset = debug_length;
                for (uint32_t j = 0; j < command.text_length; j++) debug_text[debug_length++] = text.stringContents.chars[j];
            } else {
                command.text_offset = (uint32_t)(text.stringContents.chars - text_bytes);
            }
        } else if (source->commandType == CLAY_RENDER_COMMAND_TYPE_RECTANGLE) {
            command.rgba = pack_color(source->renderData.rectangle.backgroundColor);
            command.radius = source->renderData.rectangle.cornerRadius.topLeft;
        } else if (source->commandType == CLAY_RENDER_COMMAND_TYPE_BORDER) {
            Clay_BorderRenderData border = source->renderData.border;
            command.rgba = pack_color(border.color);
            command.radius = border.cornerRadius.topLeft;
            command.border = (uint32_t)border.width.left | (uint32_t)border.width.right << 8
                | (uint32_t)border.width.top << 16 | (uint32_t)border.width.bottom << 24;
        }
        commands[index] = command;
    }
    return result.length;
}

EXPORT float layout_scroll_range(uint32_t id) {
    Clay_ScrollContainerData data = Clay_GetScrollContainerData((Clay_ElementId){ .id = id });
    return data.found ? CLAY__MAX(0, data.contentDimensions.height - data.scrollContainerDimensions.height) : 0;
}
