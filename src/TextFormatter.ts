export interface VentanaTextFormatter {
    plain(value: string): string;
    segments(value: string): readonly { text: string; color?: string | null }[];
}

export const plainTextFormatter: VentanaTextFormatter = {
    plain: value => value,
    segments: value => [{ text: value }],
};
