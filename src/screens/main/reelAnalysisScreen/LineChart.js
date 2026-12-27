import React, { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { PAD, formatShort, COLORS, formatLabel, formatNumber } from "./helpers";
import { styles } from "./styles";

export function LineChart({ values, labels, period, height }) {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState(null);

  const count = values.length;
  const usableW = Math.max(0, width - PAD.left - PAD.right);
  const usableH = height - PAD.top - PAD.bottom;
  // Multiple of 3 keeps the four Y labels unique whole numbers
  const maxValue = Math.max(3, Math.ceil(Math.max(0, ...values) / 3) * 3);
  const step = count > 1 ? usableW / (count - 1) : usableW;

  const points = values.map((value, i) => ({
    value,
    x: PAD.left + (count <= 1 ? usableW / 2 : i * step),
    y: PAD.top + usableH - (value / maxValue) * usableH,
  }));

  const xIndexes = [...new Set([0, 0.33, 0.67, 1].map((f) => Math.round((count - 1) * f)))];
  const point = selected !== null ? points[selected] : null;
  const dotSize = count > 20 ? 7 : 11;

  return (
    <View>
      <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <>
            {[0, 1, 2, 3].map((line) => {
              const y = PAD.top + (usableH / 3) * line;
              return (
                <React.Fragment key={line}>
                  <View style={[styles.gridLine, { top: y, left: PAD.left, right: PAD.right }]} />
                  <Text allowFontScaling={false} style={[styles.axisText, { top: y - 6 }]}>
                    {formatShort((maxValue * (3 - line)) / 3)}
                  </Text>
                </React.Fragment>
              );
            })}

            {/* Each line is centred on its midpoint, so rotation is exact */}
            {points.slice(0, -1).map((p, i) => {
              const next = points[i + 1];
              const dx = next.x - p.x;
              const dy = next.y - p.y;
              const length = Math.hypot(dx, dy);
              return (
                <View
                  key={`line-${i}`}
                  style={[
                    styles.line,
                    {
                      width: length,
                      left: (p.x + next.x) / 2 - length / 2,
                      top: (p.y + next.y) / 2 - 1,
                      transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
                    },
                  ]}
                />
              );
            })}

            {points.map((p, i) => {
              const size = selected === i ? 15 : dotSize;
              return (
                <View
                  key={`dot-${i}`}
                  style={[
                    styles.dot,
                    {
                      width: size,
                      height: size,
                      borderRadius: size / 2,
                      left: p.x - size / 2,
                      top: p.y - size / 2,
                    },
                    selected === i && { backgroundColor: COLORS.white },
                  ]}
                />
              );
            })}

            {/* Full-height touch columns: much easier to tap than tiny dots */}
            {points.map((p, i) => (
              <Pressable
                key={`hit-${i}`}
                accessibilityLabel={`${formatLabel(labels[i], period)}: ${p.value}`}
                onPress={() => setSelected(selected === i ? null : i)}
                style={[styles.hit, { left: p.x - step / 2, width: step }]}
              />
            ))}

            {point && (
              <View
                pointerEvents="none"
                style={[
                  styles.tooltip,
                  {
                    left: Math.max(PAD.left, Math.min(point.x - 50, width - 100)),
                    top: point.y > 55 ? point.y - 52 : point.y + 12,
                  },
                ]}
              >
                <Text style={styles.tooltipValue}>{formatNumber(point.value)}</Text>
                <Text style={styles.tooltipLabel}>{formatLabel(labels[selected], period)}</Text>
              </View>
            )}
          </>
        )}
      </View>

      <View style={styles.xAxis}>
        {width > 0 &&
          xIndexes.map((i) => (
            <Text
              key={i}
              allowFontScaling={false}
              numberOfLines={1}
              style={[styles.xLabel, { left: Math.max(0, Math.min(points[i].x - 28, width - 56)) }]}
            >
              {formatLabel(labels[i], period)}
            </Text>
          ))}
      </View>
    </View>
  );
}
