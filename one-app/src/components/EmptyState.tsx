import React, { ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LucideProps } from 'lucide-react-native';
import { colors, radii, spacing, type } from '../theme';

type Props = {
  icon: ComponentType<LucideProps>;
  title: string;
  description: string;
};

export default function EmptyState({ icon: Icon, title, description }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.iconBox}>
        <Icon color={colors.accent} size={30} strokeWidth={1.8} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxxl,
  },
  iconBox: {
    width: 64,
    height: 64,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    borderWidth: 2,
    borderColor: colors.border,
    marginBottom: spacing.xl,
  },
  title: { color: colors.text, fontSize: type.title, fontWeight: '900', textAlign: 'center' },
  description: {
    color: colors.textMuted,
    fontSize: type.body,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});