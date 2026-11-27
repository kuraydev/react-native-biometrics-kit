import { Image } from "react-native";

import icons from "../icons";
import type { IconName } from "../icons";

type Props = {
  name: IconName;
  size: number;
  color: string;
};

const Icon = ({ name, size, color }: Props) => (
  <Image
    accessible={false}
    source={icons[name]}
    style={{ width: size, height: size, tintColor: color }}
  />
);

export default Icon;
