# 정글 탐험 포켓몬 미리보기

이상해씨(#1), 이상해풀(#2), 이상해꽃(#3)의 앞면과 뒷면 PNG를 PokéAPI 스프라이트 아카이브에서 가져왔다. 파일 이름을 바꿨으며 이미지 내용은 원본과 같다. 각 파일은 96×96픽셀이다.

| 게임 파일 | 원본 파일 |
| --- | --- |
| bulbasaur-front.png / bulbasaur-back.png | 1.png / back/1.png |
| ivysaur-front.png / ivysaur-back.png | 2.png / back/2.png |
| venusaur-front.png / venusaur-back.png | 3.png / back/3.png |

원본은 Pokémon Black/White 전투 스프라이트다. PokéAPI는 파일을 제공하는 아카이브이며, 이 기록은 원작 그래픽에 대한 이용 허락을 뜻하지 않는다. [파일과 원본 버전](https://github.com/PokeAPI/sprites/tree/97d1af6e69e0ca7b988526c1722d4e7f63ab5790/sprites/pokemon/versions/generation-v/black-white)

## 캐릭터 모델 및 선택 화면

1.glb, 2.glb, 3.glb는 각각 이상해씨, 이상해풀, 이상해꽃 모델이다. 브라우저가 실행 중에 별도 Draco 디코더를 받지 않도록 glTF Transform 4.2.1로 메시 압축을 해제한 뒤 WebP 텍스처와 스켈레톤을 보존했다. 이상해씨는 모델에 포함된 idle, walk, fight_b 클립을 사용한다. 다른 두 모델은 클립이 없어 정글에서 이동할 때 다리 관절을, 관찰할 때 머리 관절을 움직인다. [원본 GLB](https://github.com/Pokemon-3D-api/assets/tree/429de1288cea0d43f5b4f56305d2276e94239d65/models/opt/regular)

파이리(4.glb)와 꼬부기(7.glb)도 같은 버전의 원본 GLB에서 Draco 압축만 해제했다. 이동 시 팔·다리·꼬리, 관찰 시 머리와 꼬리에 원본 관절을 사용한다.

선택 화면의 *-front-hd.png 다섯 장은 PokéAPI 아카이브에 있는 Pokémon HOME 앞모습을 사용한다. [원본 PNG](https://github.com/PokeAPI/sprites/tree/97d1af6e69e0ca7b988526c1722d4e7f63ab5790/sprites/pokemon/other/home)

## 파이리·꼬부기 진화 모델과 초상화

| 포켓몬 | 모델 | 초상화 |
| --- | --- | --- |
| 리자드 | 5.glb | 5.png |
| 리자몽 | 6.glb | 6.png |
| 어니부기 | 8.glb | 8.png |
| 거북왕 | 9.glb | 9.png |

모델은 glTF Transform 4.2.1과 Draco 1.5.7로 메시 압축을 해제했다. WebP 텍스처와 스켈레톤을 보존했으며 리자몽에는 원본의 `Chariard_dizzy` 클립이 포함되어 있다. [원본 GLB와 커밋](https://github.com/Pokemon-3D-api/assets/tree/429de1288cea0d43f5b4f56305d2276e94239d65/models/opt/regular)

초상화는 PokéAPI 아카이브의 512×512 Pokémon HOME 앞모습을 그대로 사용한다. [원본 PNG와 커밋](https://github.com/PokeAPI/sprites/tree/97d1af6e69e0ca7b988526c1722d4e7f63ab5790/sprites/pokemon/other/home)
