---
layout: post
title: '[펌웨어 분석 기초 #2] 컴퓨터 구조와 Linux 바이너리 실행 환경'
date: 2026-12-29 00:00:00 +0900
categories:
  - security
tags:
  - linux
  - router
  - firmware
  - os
  - security
  - memory
  - cpu
notion_id: 4454b276-66b0-808c-85e8-e946d84fdfc5
---

## 1. CPU Architecture

### 1.1 CPU Architecture란?

CPU Architecture는 CPU가 명령어를 이해하고 실행하는 방식과 컴퓨터의 기본적인 동작 구조를 정의하는 개념이다.

CPU는 우리가 작성한 C, C++, Python 등의 코드를 이해하지 못해, CPU가 이해할 수 있는 형태의 기계어가  필요하다.

예를 들어 다음과 같은 코드가 있다고 할 때

~~~c
int add(int a, int b)
{
    return a + b;
}
~~~

이 코드는 동일한 기능을 수행하더라도 어떤 CPU를 대상으로 컴파일 하느냐에 따라 서로 다른 기계어로 번역된다.

<img src="{{ '/assets/images/posts/2026-12-29-firmware-analysis-02/image-001.png' | relative_url }}" alt="image">

이게 바로 동일한 Linux 운영체제를 사용하더라도 공유기에서 실행되는 프로그램을 일반적인 PC에서 그대로 실행하기 어려운 이유이다.

### 1.2 ISA(Instruction Set Architecture)

ISA는 CPU가 이해하고 실행할 수 있는 명령어와 프로그래머에게 보이는 동작 규칙을 정의한 명세이다.

ISA에 포함되는 것들

- 사용할 수 있는 명령어

- 레지스터 종류와 크기

- 데이터 표현 방식

- 메모리 접근 방식

- 산술 및 논리 연산 방식

- 분기 및 제어 흐름

- 명령어 인코딩 방식

대표적인 ISA

<table><thead><tr><th><strong>ISA</strong></th><th><strong>비트</strong></th><th><strong>주요 사용 환경</strong></th></tr></thead><tbody><tr><th><strong>x86</strong></th><td>32bit</td><td>구형 PC</td></tr><tr><th><strong>x86-64</strong></th><td>64bit</td><td>데스크톱, 노트북, 서버</td></tr><tr><th><strong>ARM AArch32</strong></th><td>32bit</td><td>임베디드 장비, 공유기</td></tr><tr><th><strong>ARM AArch64</strong></th><td>64bit</td><td>최신 공유기, 스마트폰, 서버</td></tr><tr><th><strong>MIPS32</strong></th><td>32bit</td><td>구형 및 저사양 네트워크 장비</td></tr><tr><th><strong>MIPS64</strong></th><td>64bit</td><td>일부 네트워크 장비</td></tr><tr><th><strong>RISC-V</strong></th><td>32/64bit 등</td><td>임베디드 시스템 및 다양한 컴퓨팅 장비</td></tr></tbody></table>

### 1.3 CISC와 RISC

CPU 명령어 설계 방식은 전통적으로 CISC와 RISC로 구분된다.

#### CISC - x86, x86-64

> 복잡한 연산을 하나의 명령어로 수행할 수 있도록 설계하는 방식<br>메모리 접근을 연산 명령어로도 가능하다

#### RISC - ARM, MIPS, RISC-V

> 상대적으로 단순하고 규칙적인 명령어를 조합하여 연산을 수행하도록 설계하는 방식<br>메모리 접근 시 일반적으로 Load/Store 명령어를 사용한다

### 1.4 Register

Register는 CPU 내부에 존재하는 매우 빠른 저장공간이다.

CPU가 연산을 수행할 때 필요한 데이터, 메모리 주소, 실행 위치 등을 저장한다.

일반적인 저장장치의 계층 구조는 다음과 같다.

~~~markdown
Register (CPU 내부)
    │
    ▼
L1 Cache
    │
    ▼
L2 Cache
    │
    ▼
L3 Cache
    │
    ▼
   RAM
    │
    ▼
Flash Memory / SSD
~~~

일반적으로 위로 갈수록 접근속도가 빠르고 용량이 작다. 임베디드 CPU에 따라 일부 캐시 계층은 생략될 수 있다.

#### 주요 레지스터 종류

<table><thead><tr><th><strong>레지스터</strong></th><th><strong>명칭</strong></th><th><strong>역할</strong></th></tr></thead><tbody><tr><th><strong>PC</strong></th><td>Program Counter</td><td>명령어 실행 위치 관리</td></tr><tr><th><strong>SP</strong></th><td>Stack Pointer</td><td>현재 스택 위치 관리</td></tr><tr><th><strong>FP</strong></th><td>Frame Pointer</td><td>함수의 스택 프레임 기준점</td></tr><tr><th><strong>LR</strong></th><td>Link Register</td><td>일부 아키텍처에서 함수 복귀 주소 저장</td></tr><tr><th><strong>GPR</strong></th><td>General Purpose Register</td><td>일반적인 데이터 및 연산 결과 저장</td></tr><tr><th><strong>Status Register</strong></th><td>상태 레지스터</td><td>연산 결과와 CPU 상태 정보 저장</td></tr></tbody></table>

#### 아키텍처별 레지스터 비교

<table><thead><tr><th><strong>역할</strong></th><th><strong>x86-64</strong></th><th><strong>AArch64</strong></th><th><strong>MIPS32</strong></th></tr></thead><tbody><tr><th><strong>프로그램 카운터</strong></th><td>RIP</td><td>PC</td><td>PC</td></tr><tr><th><strong>스택 포인터</strong></th><td>RSP</td><td>SP</td><td><code>$sp</code></td></tr><tr><th><strong>프레임 포인터</strong></th><td>RBP</td><td>X29</td><td><code>$fp</code></td></tr><tr><th><strong>복귀 주소</strong></th><td>일반적으로 스택</td><td>X30</td><td><code>$ra</code></td></tr><tr><th><strong>일반 레지스터 예시</strong></th><td>RAX, RBX</td><td>X0, X1</td><td><code>$t0</code>, <code>$t1</code></td></tr></tbody></table>

위 표에서 MIPS32에 스택 포인터, 프레임 포인터 등 여기에만 <code>$</code>가 앞에 붙는 이유는 어셈블리 문법에 따른 레지스터 표기방식에 차이가 있기 때문이다.

또한 프레임 포인터는 컴파일러 최적화에 따라 사용하지 않을 수도 있다.

## 2. Endianness

### 2.1 Endianness란?

Endianness는 여러 바이트로 구성된 데이터를 메모리에 저장하거나 전송할 때 사용하는 바이트 순서를 의미한다.

컴퓨터의 메모리는 일반적으로 1바이트 단위로 주소가 부여된다.

그러나 <code>int</code>와 같은 자료형은 일반적으로 4바이트를 사용하기 때문에 어느 바이트부터 저장할 것인지 규칙이 필요하다.

대표적으로 두 가지 방식이 존재하며 다음과 같다.

- Big Endian

- Little Endian

### 2.2 Big Endian과 Little Endian

~~~c
uint32_t value = 0x12345678;
~~~

위와 같은 변수가 있다고 할 때, 이 값은 총 4바이트로 구성되어 있다.

~~~c
0x12  0x34  0x56  0x78
~~~

이를 메모리 주소 <code>0x1000</code>부터 저장한다고 가정했을 때

<table><thead><tr><th><strong>메모리 주소</strong></th><th><strong>Big Endian</strong></th><th><strong>Little Endian</strong></th></tr></thead><tbody><tr><td><code>0x1000</code></td><td><code>12</code></td><td><code>78</code></td></tr><tr><td><code>0x1001</code></td><td><code>34</code></td><td><code>56</code></td></tr><tr><td><code>0x1002</code></td><td><code>56</code></td><td><code>34</code></td></tr><tr><td><code>0x1003</code></td><td><code>78</code></td><td><code>12</code></td></tr></tbody></table>

#### Big Endian

가장 중요한 바이트를 낮은 메모리 주소에 저장하는 방식이다. (일반적으로 생각하는 순차에 맞게)

~~~c
12 34 56 78
~~~

#### Little Endian

가장 덜 중요한 바이트를 낮은 메모리 주소에 저장하는 방식이다. (Big Endian의 반대로)

~~~c
78 56 34 12
~~~

메모리에 저장된 순서는 다르지만 올바른 Endianness로 해석하면 두 값 모두 <code>0x12345678</code>이다.

### 2.3 아키텍처별 Endianness

<table><thead><tr><th><strong>아키텍처</strong></th><th><strong>Endianness</strong></th></tr></thead><tbody><tr><th><strong>x86</strong></th><td>Little Endian</td></tr><tr><th><strong>x86-64</strong></th><td>Little Endian</td></tr><tr><th><strong>ARM</strong></th><td>두 방식 지원 가능, 일반적으로 Little Endian</td></tr><tr><th><strong>AArch64</strong></th><td>데이터 접근에서 두 방식 지원 가능, 일반적으로 Little Endian</td></tr><tr><th><strong>MIPS</strong></th><td>Big Endian / Little Endian</td></tr></tbody></table>

이러한 Endianness를 고려하지 않는다면 같은 4바이트 데이터를 해석하는 과정에서 방식에 따라 차이가 발생하게 된다.

<table><thead><tr><th>해석 방식</th><th>16진수 값</th><th>10진수 값</th></tr></thead><tbody><tr><td>Big Endian</td><td><code>0x01000000</code></td><td>16,777,216</td></tr><tr><td>Little Endian</td><td><code>0x00000001</code></td><td>1</td></tr></tbody></table>

동일한 데이터임에도 전혀 다른 값으로 변해버린다.

펌웨어 헤더에 저장된 파일 크기나 버전, 메모리 주소 등의 숫자를 이해할 때 이러한 차이를 고려해야한다.

### 2.4 Network Byte Order

네트워크 통신에서 서로 다른 CPU 아키텍처를 사용하는 장치 사이에서도 데이터를 동일하게 해석할 수 있도록 약속된 바이트 순서를 사용한다.

TCP/IP에서 사용하는 전통적인 Network Byte Order는 Big Endian이다.

Linux 에서는 다음과 같은 함수를 제공하고 있다.

<code>htons()</code> : Host → Network, 16bit<br><code>htonl()</code> : Host → Network, 32bit<br><code>ntohs()</code> : Network → Host, 16bit<br><code>ntohl()</code> : Network → Host, 32bit

#### 주의할 점

Endianness는 여러 바이트로 구성된 <strong>숫자형 데이터</strong>에 적용되는 개념이지 일반적이 ASCII 문자열 같은 데이터에는 사용하지 않는다.

일반적인 ASCII 문자열 <code>ABCD</code>는 다음과 같이 저장된다.

~~~c
41 42 43 44 00
~~~

Little Endian이라고 해서 문자열이 <code>DCBA</code>로 저장되는 것은 아니다.

## 3. 컴파일 과정

### 3.1 소스코드 → 실행파일

공유기 내부에 존재하는 실행 프로그램 중 상당수가 C 또는 C++로 개발된다.

이러한 실행 프로그램들은 다음과 같은 과정을 거쳐 소스 코드에서 실행 파일로 변환된다.

~~~plaintext
Source Code (main.c)
    │
    ▼
Preprocessor (전처리)
    │
    ▼
Preprocessed Code (main.i)
    │
    ▼
Compiler (컴파일)
    │
    ▼
Assembly Code (main.s)
    │
    ▼
Assembler (어셈블)
    │
    ▼
Object File (main.o)     Library
    │                       │
    ├───────────────────────┘
    ▼
Linker (링킹)
    │
    ▼
Executable File (ELF)
~~~

### 3.2 Preprocessing (전처리)

이 과정에서는 소스코드에 작성된 Preprocess 지시문을 처리한다.

만약 다음과 같은 코드가 있다면

~~~c
#include <stdio.h>

#define NUMBER 10

int main(void)
{
    printf("%d\n", NUMBER);
    return 0;
}
~~~

전처리 과정에서는 다음과 같은 작업이 수행된다.

- <code>#include</code> 헤더 파일 내용 포함

- <code>#define</code> 매크로 치환

- <code>#ifdef</code> 조건부 컴파일 치환

- 주석 제거

위 코드에서 <code>NUMBER</code>는 <code>10</code>으로 치환된다.

### 3.3 Compilation(컴파일)

전처리된 코드를 대상 CPU에서 실행할 수 있는 어셈블리 코드 등으로 변환하는 과정이다.

- 어휘 분석

- 구문 분석

- 의미 분석

- 중간 표현 생성

- 코드 최적화

- 대상 아키텍처 코드 생성

이 과정에서 Abstract Syntac Tree(AST)와 Intermediate Representation(IR) 같은 개념이 등장한다

#### AST

소스코드의 문법적 구조를 트리 형태로 표현한 자료구조이다.

~~~c
result = a + b * c;
~~~

AST는 다음과 같이 표현할 수 있다.

<img src="{{ '/assets/images/posts/2026-12-29-firmware-analysis-02/image-002.png' | relative_url }}" alt="image">

곱셈(*)이 덧셈(+)보다 우선적으로 처리되는 문법 구조를 확인할 수 있다.

#### IR

IR은 컴파일러가 프로그램을 처리하거나 최적화하기 위해 사용하는 중간 표현이다.

위 코드를 단순한 IR 형태로 바꾸면 다음과 같이 변환이 가능하다.

~~~c
t1 = b * c
t2 = a + t1
result = t2
~~~

대표적으로 LLVM IR, GCC GIMPLE, Ghidra의 P-code 등이 있다.

Ghidra의 P-code는 기계어 명령어의 동작을 공통된 형태로 표현하는데 사용되는 중간 표현이다.

### 3.4 Assembly

Assembler는 어셈블리 코드를 CPU가 이해할 수 있는 기계어로 변환한다.

이 과정의 결과물은 일반적으로 <code>.o</code> 확장자를 사용하는 오브젝트 파일이며, 오브젝트 파일에는 다음과 같은 정보가 포함된다.

- 기계어

- 변수 데이터

- 심볼 정보

- 재배치 정보

- 외부 함수 참조 정보

아직 외부 라이브러리나 다른 오브젝트 파일과 연결되지 않았기에 독립적인 실행 파일로 사용할 수 없다.

### 3.5 Linking(링킹)

Linker는 여러 오브젝트 파일과 라이브러리 사이의 참조 관계를 처리하여 최종 실행 파일을 생성한다.

예를 들어 다음과 같은 세 오브젝트 파일이 존재한다고 할 때

~~~plaintext
main.c
network.c
config.c
~~~

각 파일이 개별적으로 컴파일 후 링커에 의해 하나의 프로그램으로 만들어진다.

~~~plaintext
 main.c      network.c      config.c
    │            │              │
    ▼            ▼              ▼
 main.o      network.o      config.o      Libraries
    │            │              │             │
    └────────────┼──────────────┴─────────────┘
                 │
                 ▼
               Linker
                 │
                 ▼
           Executable ELF
~~~

### 3.6 Cross Compilation

Cross Compilation은 현재 컴파일 작업을 수행하는 시스템과 실제 프로그램이 실행될 시스템의 아키텍처가 다른 경우 사용하는 컴파일 방식이다.

공유기 개발자가 공유기용 프로그램을 개발할 때, 일반적인 x86-64 Ubuntu PC에서 ARM 기반 공유기용 프로그램을 개발한다고 할 때

<img src="{{ '/assets/images/posts/2026-12-29-firmware-analysis-02/image-003.png' | relative_url }}" alt="image">

위와 같은 과정을 거쳐 개발하게 된다.

<table><thead><tr><th><strong>용어</strong></th><th><strong>의미</strong></th></tr></thead><tbody><tr><th><strong>Native Compilation</strong></th><td>현재 시스템에서 실행할 프로그램을 컴파일</td></tr><tr><th><strong>Cross Compilation</strong></th><td>다른 대상 시스템에서 실행할 프로그램을 컴파일</td></tr><tr><th><strong>Cross Compiler</strong></th><td>다른 대상 환경을 위한 컴파일러</td></tr><tr><th><strong>Toolchain</strong></th><td>컴파일러, 링커, 어셈블러 등의 도구 모음</td></tr><tr><th><strong>Sysroot</strong></th><td>대상 시스템의 헤더와 라이브러리 등을 제공하는 디렉터리</td></tr></tbody></table>

## 4. ELF (Executable and Linkable Format)

### 4.1 ELF란?

ELF는 Linux 및 여러 Unix 계열 운영체제에서 사용하는 실행 파일, 목적 파일, 공유 라이브러리 등의 표준 파일 형식이다.

<table><thead><tr><th><strong>운영체제</strong></th><th><strong>파일 형식</strong></th></tr></thead><tbody><tr><th><strong>Windows</strong></th><td>PE (Portable Executable)</td></tr><tr><th><strong>Linux</strong></th><td>ELF (Executable and Linkable Format)</td></tr><tr><th><strong>macOS</strong></th><td>Mach-O</td></tr></tbody></table>

Windows에서는 <code>.exe</code>, <code>.dll</code>등의 확장자를 자주 사용하지만 Linux에서는 실행 파일에 확장자가 없는 경우가 많다.

예를 들어 <code>/bin/busybox</code>나 <code>/user/sbin/httpd</code>, <code>/lib/libc.so</code>와 같은 파일들도 확장자는 없지만 모두 ELF 형식일 수 있다.

### 4.2 ELF 파일의 전체 구조

ELF는 크게 다음과 같은 구조로 구성된다.

~~~plaintext
ELF File
├── ELF Header
├── Program Header Table
├── Sections
│   ├── .text
│   ├── .rodata
│   ├── .data
│   ├── .bss
│   ├── .symtab
│   ├── .strtab
│   ├── .dynsym
│   ├── .dynstr
│   ├── .plt
│   └── .got
└── Section Header Table
~~~

### 4.3 ELF Header

ELF Header는 해당 ELF 파일에 대한 기본 정보를 담고 있다.

<table><thead><tr><th><strong>필드</strong></th><th><strong>설명</strong></th></tr></thead><tbody><tr><th><strong>Magic</strong></th><td>ELF 파일 식별 정보</td></tr><tr><th><strong>Class</strong></th><td>ELF32 또는 ELF64</td></tr><tr><th><strong>Data</strong></th><td>Endianness</td></tr><tr><th><strong>OS/ABI</strong></th><td>운영체제 및 ABI 관련 정보</td></tr><tr><th><strong>Type</strong></th><td>ELF 파일 유형</td></tr><tr><th><strong>Machine</strong></th><td>대상 CPU 아키텍처</td></tr><tr><th><strong>Entry Point</strong></th><td>프로그램 실행 시작 가상 주소</td></tr><tr><th><strong>Program Header Offset</strong></th><td>Program Header Table 시작 위치</td></tr><tr><th><strong>Section Header Offset</strong></th><td>Section Header Table 시작 위치</td></tr></tbody></table>

ELF 파일의 처음 4바이트는 다음과 같다고 했을 때

~~~plaintext
7F 45 4C 46 -> 각각 MaigcNumber, E, L, F 를 의미함
~~~

<code>7F</code> : ELF 식별용 첫 번째 바이트

<code>45</code> :  ASCII E

<code>4C</code> : ASCII L

<code>46</code> : ASCII F

#### ELF 파일 유형

<table><thead><tr><th>유형</th><th>명칭</th><th>설명</th></tr></thead><tbody><tr><td><code>ET_REL</code></td><td>Relocatable</td><td>재배치 가능한 목적 파일</td></tr><tr><td><code>ET_EXEC</code></td><td>Executable</td><td>실행 파일</td></tr><tr><td><code>ET_DYN</code></td><td>Shared Object</td><td>공유 라이브러리 또는 PIE 실행 파일 등</td></tr><tr><td><code>ET_CORE</code></td><td>Core File</td><td>프로세스 상태를 저장한 코어 덤프</td></tr></tbody></table>

#### Entry Point와 main()

Entry Point는 운영체제가 프로그램의 실행을 시작하기 위해 사용하는 주소이다.

C 프로그램에서는 일반적으로 <code>main()</code> 이전에 런타임 초기화 과정이 존재한다.

~~~plaintext
프로그램 실행 요청
    │
    ▼
 ELF 로딩
    │
    ▼
동적 링커 초기화 (필요한 경우)
    │
    ▼
 _start
    │
    ▼
C Runtime 초기화
    │
    ▼
  main()
    │
    ▼
프로그램 종료 처리
~~~

즉, C 코드에 존재하는 <code>main()</code>과 ELF Entry Point는 일반적으로 서로 다른 위치에 존재한다.

### 4.4 Section

Section은 프로그램의 코드, 데이터, 심볼 등의 정보를 목적에 따라 구분한 논리적인 영역이다.

다음과 같은 코드에서

~~~c
#include <stdio.h>

int count = 10;
int total;

const char message[] = "Hello Router";

int main(void)
{
    int number = 5;

    printf("%s\n", message);
    return 0;
}
~~~

컴파일 결과를 가정하면 다음과 같이 구분이 가능하다.

<table><thead><tr><th>코드</th><th>저장 영역</th></tr></thead><tbody><tr><td><code>main()</code>의 기계어</td><td><code>.text</code></td></tr><tr><td><code>count = 10</code></td><td><code>.data</code></td></tr><tr><td><code>total</code></td><td><code>.bss</code></td></tr><tr><td><code>&quot;Hello Router&quot;</code></td><td><code>.rodata</code></td></tr><tr><td>지역변수 <code>number</code></td><td>실행 중 Stack 또는 Register 등</td></tr><tr><td><code>printf()</code></td><td>일반적으로 외부 C 라이브러리 참조</td></tr></tbody></table>

### 4.5 Section과 Segment의 차이

- Section은 프로그램을 구성하는 코드와 데이터를 논리적으로 구분하는 단위

- Segment는 프로그램을 메모리에 적재하거나 실행 환경을 구성하기 위한 단위

<img src="{{ '/assets/images/posts/2026-12-29-firmware-analysis-02/image-004.png' | relative_url }}" alt="image">

하나의 Segment 안에 여러 Section이 포함될 수 있다.

#### Section

목적 : 링킹 및 논리적 구분

사용 주체 : 컴파일러, 링커, 분석 도구

관리 정보 : Section Header Table

ex) <code>.text</code>, <code>.data</code>

#### Segment

목적 : 프로그램 로딩 및 실행

사용 주체 : 커널, 로더

관리 정보 : Program Header Table

ex) <code>PT_LOAD</code>, <code>PT_INTERP</code>

### 4.6 Stripped Binary

Stripped Binary는 실행에 필수적이지 않은 심볼 정보나 디버깅 정보 등이 제거된 바이너리이다.

임베디드 시스템에서는 저장공간을 절약하기 위해 이러한 정보가 제거된 상태로 프로그램을 배포하는 경우가 있다.

이 개념은 디컴파일된 결과가 원본 소스코드와 다른 이유를 이해하는데 필요하다.

원본 코드에 존재했던 함수명, 지역변수명, 주석, 자료형 정보 등이 최종 바이너리에 모두 보존되지 않기 때문이다.

## 5. 정적 링킹과 동적 링킹

### 5.1 Library란?

라이브러리는 여러 프로그램에서 공통으로 사용되는 기능을 모아 놓은 코드의 집합이다.

C 언어에서 <code>printf()</code>, <code>malloc()</code> 같은 함수를 사용할 수 있는 것도 라이브러리 덕분이다.

### 5.2 Static Linking(정적 링킹)

정적 링킹은 프로그램을 빌드할 때 필요한 라이브러리 코드를 실행 파일에 포함하는 방식이다.

일반적으로 <code>.a</code> 형식의 정적 라이브러리를 사용한다.

장점

- 실행 시 공유 라이브러리 의존성을 줄임

- 배포 환경 구성이 상대적으로 단순

- 특정 라이브러리 버전에 대한 의존성이 낮음

단점

- 실행 파일 크기가 커짐

- 여러 프로그램에 동일한 라이브러리 코드가 중복될 수 있음

- 라이브러리 수정 시 관련 프로그램을 다시 빌드해야함

### 5.3 Dynamic Linking(동적 링킹)

동적 링킹은 프로그램 실행 시 필요한 공유 라이브러리를 연결하는 방식이다.

일반적으로 <code>.so</code> 확장자를 사용하는 Shared Object를 사용한다.

<img src="{{ '/assets/images/posts/2026-12-29-firmware-analysis-02/image-005.png' | relative_url }}" alt="image">

여러 프로그램이 하나의 공유 라이브러리를 사용할 수 있기 때문에 저장공간과 메모리를 효율적으로 활용한다.

장점

- 프로그램별 실행 파일의 크기 감소

- 라이브러리 코드 공유 가능

- 호환되는 라이브러리를 단독으로 업데이트 가능

단점

- 필요한 라이브러리가 존재해야 함

- 라이브러리 버전과 ABI 호환성에 영향을 받음

- 실행 시 라이브러리 로딩 과정 필요

### 5.4 Dynamic Linker

동적 링커는 동적으로 링크된 프로그램들이 실행될 때 필요한 라이브러리를 찾고 메모리에 매핑해서 심볼을 연결하는 역할을 수행한다.

동적으로 링크된 ELF의 실행 과정을 단순화 하면 다음과 같다.

~~~plaintext
ELF 실행 요청
    │
    ▼
Kernel이 ELF Header 확인
    │
    ▼
PT_INTERP 정보 확인
    │
    ▼
Dynamic Linker 실행
    │
    ▼
필요한 Shared Library 로딩
    │
    ▼
심볼 연결 및 재배치
    │
    ▼
프로그램 실행 시작
~~~

## 6. ABI와 Calling Convention

### 6.1 ABI란?

ABI는 Application Binary Interface의 약자로, 바이너리 수준에서 서로 다른 프로그램이나 라이브러리가 상호작용하기 위한 규칙이다.

ABI에는 다음과 같은 내용이 포함된다.

- 자료형의 크기와 정렬 방식

- 함수 인자 전달 방식

- 반환값 전달 방식

- 레지스터 사용 규칙

- 스택 구성 규칙

- 바이너리 형식

- 시스템 호출 규약

#### API와 ABI의 차이

<table><thead><tr><th>구분</th><th>API</th><th>ABI</th></tr></thead><tbody><tr><td>전체 명칭</td><td>Application Programming Interface</td><td>Application Binary Interface</td></tr><tr><td>적용 수준</td><td>소스코드</td><td>바이너리</td></tr><tr><td>주요 대상</td><td>개발자</td><td>컴파일러, 운영체제, 라이브러리</td></tr><tr><td>대표 예시</td><td>함수 선언과 사용 방법</td><td>함수 인자를 전달하는 레지스터</td></tr></tbody></table>

다음과 같은 코드가 있다고 할 때

~~~c
int add(int a, int b);
~~~

함수의 이름, 인자 개수, 자료형, 반환형은 API에 해당하고, 컴파일 된 프로그램에서 <code>a</code>와 <code>b</code>를 어떤 레지스터에 저장하고 반환값을 어디에 전달할 것인지는 ABI에서 정의하는 호출 규약과 관련된다.

### 6.2 Calling Convention

Calling Convention운 함수를 호출할 때 호출자와 피호출자가 따라야 하는 규칙이다.

- 함수 인자를 어디에 저장할 것인지?

- 반환 값은 어디에 저장할 것인지?

- 어떤 레지스터를 보존해야 하는지?

- 함수 호출 이후 어디로 돌아갈 것인지?

- 스택을 어떻게 관리할 것인지?

### 6.3 ABI가 중요한 이유

두 프로그램이 아래와 같은 조건을 모두 만족한다고 하자.

- 동일한 ARM CPU 사용

- 동일한 Linux 운영체제 사용

- 동일한 C 언어로 개발

- 동일한 함수 이름 사용

그런데 하나는 부동소수점 인자를 일반 레지스터로 전달하고, 다른 하나는 부동소수점 전용 레지스터로 전달한다면 정상적으로 함수 호출이 이루어지지 않을 수 있다.

결국 프로그램의 호환성이라는 것은 CPU Architecture 뿐만 아니라 ABI도 고려해야하는 것이다.

## 7. Process와 Memory Structure

### 7.1 Program과 Process의 차이

Program은 저장장치에 존재하는 실행 가능한 파일이고, Process는 프로그램이 실행되고 있는 상태이다.

<table><thead><tr><th>구분</th><th>Program</th><th>Process</th></tr></thead><tbody><tr><td>상태</td><td>정적</td><td>동적</td></tr><tr><td>주요 위치</td><td>Flash, SSD 등</td><td>메모리 및 커널 관리 구조</td></tr><tr><td>PID</td><td>없음</td><td>존재</td></tr><tr><td>CPU 사용</td><td>없음</td><td>실행 중 사용</td></tr><tr><td>예시</td><td><code>/usr/sbin/httpd</code> 파일</td><td>실행 중인 httpd 프로세스</td></tr></tbody></table>

하나의 프로그램으로 여러 개의 프로세스가 생성될 수 있다.

### 7.2 프로세스의 가상 메모리 구조

Linux에서 각 프로세스는 일반적으로 독립적인 가상 주소 공간을 가진다.

~~~c
높은 메모리 주소 (High Address)
    │
    │
	Stack              # 지역변수 및 함수 호출 정보
    │
    │
여유 가상 주소 공간
    │
    │
Memory Mapping     # 공유 라이브러리 및 mmap
    │
    │
	Heap               # 동적 할당 메모리
    │
    │
BSS (.bss)         # 초기값이 0인 전역 및 정적변수
    │
    │
Data (.data)       # 초기값이 0이 아닌 전역 및 정적변수
    │
    │
ROData (.rodata)   # 읽기 전용 문자열 및 상수
    │
    │
Text (.text)       # 실행 코드
    │
    │
낮은 메모리 주소 (Low Address)
~~~

### 7.3 Stack

Stack은 함수 호출과 관련된 데이터를 관리하는 메모리 영역이다.

- 지역변수

- 함수 인자

- 함수 복귀에 필요한 정보

- 보존해야 하는 레지스터 값

- 임시 데이터

위와 같은 정보들이 저장된다.

각 함수가 호출될 때 함수 실행에 필요한 공간인 Stack Frame이 생성될 수 있고 함수가 종료되면 해당 공간이 종료된다.

컴파일러 최적화에 따라 스택 프레임이 생략되거나 함수 자체가 인라인 되는 경우도 있다.

### 7.4 Heap

Heap은 프로그램 실행 중 필요한 크기의 메모리를 동적으로 할당하기 위한 영역이다.

C 언어에서는 다음과 같은 함수를 사용한다.

~~~c
#include <stdlib.h>

int main(void)
{
    int *numbers = malloc(sizeof(int) * 10);

    if (numbers == NULL)
        return 1;

    numbers[0] = 100;

    free(numbers);

    return 0;
}
~~~

위 코드에서 <code>numbers</code>라는 포인터 변수는 지역변수이고, <code>malloc()</code>으로 할당한 실제 데이터 공간은 동적 할당 영역에 존재한다.

## 8. IPC(Inter-Process Communication)

### 8.1 IPC란?

IPC는 서로 다른 프로세스 사이에서 데이터를 전달하거나 동작을 동기화하기 위한 기술이다.

Linux에서는 각 프로세스가 독립적인 가상 주소 공간을 가지기 때문에 일반적으로 다른 프로세스의 변수에 직접 접근할 수 없다.

공유기에 다음 세 가지 프로그램이 실행되고 있다고 할 때

- Web Server

- Configuration Manager

- Wi-Fi Daemon

웹 서버가 사용자로부터 Wi-Fi 이름 변경 요청을 받았다면 설정 관리 프로그램에 해당 내용을 전달해야 하고, 설정 관리 프로그램은 다시 Wi-Fi 서비스에 설정 변경 사실을 전달해야한다.

이 과정에서 IPC가 활용된다.

~~~plaintext
Web Server -> IPC -> Configuration Manager -> IPC -> Wi-Fi Daemon
~~~

### 8.2 주요 IPC 방식

Pipe

기본 단방향 통신 형태, 프로세스 간 데이터 스트림 전달

한 프로세스의 출력 데이터를 다른 프로세스의 입력으로 전달하는 방식

Linux에서 사용하는 <code>|</code> 연산자가 대표적인 예시이다.

~~~bash
ls | wc -l
~~~

Named Pipe(FIFO)

파일 시스템에 이름과 경로를 가지는 IPC 방식

서로 부모-자식 관계가 없는 프로세스도 동일한 FIFO 경로를 이용하여 데이터를 전달 할 수 있다.

일반 파일과 비슷한 경로를 가지지만 데이터가 일반 파일의 내용처럼 지속적으로 저장되지는 않는다.

Unix Domain Socket

동일한 Linux 시스템 내부에서 프로세스가 소켓을 통해 통신하는 방식이다.

TCP/IP소켓과 유사한 인터페이스를 사용하지만 일반적으로 IP 주소와 포트 대신 로컬 경로 등의 주소를 이용한다.

Shared Memory

두 개 이상의 프로세스가 동일한 메모리 영역을 공유하는 방식이다.

<img src="{{ '/assets/images/posts/2026-12-29-firmware-analysis-02/nested-4b94b27666b082989968818c3e672afb.png' | relative_url }}" alt="image">

공유 메모리를 구성한 이후에는 프로세스가 해당 메모리를 직업 읽고 쓸 수 있기 때문에 대량의 데이터를 전달할 때 효율적이다.

하지만 여러 프로세스가 동시에 공유 메모리를 수정하면 일관성이 깨질 수 있기 때문에 동기화가 필요하다.

Read-Write Lock이 여기에 해당되는 동기화 기술이다.

Message Queue

프로세스가 메시지를 큐에 넣고 다른 프로세스가 해당 메시지를 가져가는 방식이다.

<img src="{{ '/assets/images/posts/2026-12-29-firmware-analysis-02/nested-b734b27666b08314a2e5014a0f64a7d1.png' | relative_url }}" alt="image">

송신자와 수신자가 항상 동시에 동작하지 않아도 된다는 특징이 있다.

Signal

Signal은 특정 이벤트가 발생했음을 프로세스에 알리는 방식이다.

<table><thead><tr><th>Signal</th><th>의미</th></tr></thead><tbody><tr><td><code>SIGINT</code></td><td>인터럽트 요청</td></tr><tr><td><code>SIGTERM</code></td><td>정상 종료 요청</td></tr><tr><td><code>SIGKILL</code></td><td>강제 종료</td></tr><tr><td><code>SIGHUP</code></td><td>연결 종료 통지 또는 관례적인 설정 재로딩</td></tr><tr><td><code>SIGCHLD</code></td><td>자식 프로세스 상태 변경</td></tr><tr><td><code>SIGSEGV</code></td><td>잘못된 메모리 접근 등에 따른 오류 통지</td></tr></tbody></table>

ubus

OpenWrt에서 사용하는 IPC 및 RPC 시스템이다.

OpenWrt 내부의 여러 서비스가 정보를 교환하거나 다른 서비스의 기능을 호출할 수 있도록 지원한다.

ubus는 Unix Domain Socket을 기반으로 서비스가 객체와 메서드를 제공하고 다른 프로그램이 이를 호출할 수 있도록 지원한다.

<img src="{{ '/assets/images/posts/2026-12-29-firmware-analysis-02/nested-81d4b27666b083f3b3480192d6d7d335.png' | relative_url }}" alt="image">

통신 관계를 단순화한 예시이다.

ubusd - 메시지 전달을 관리하는 중앙 데몬

libubus - 프로그램에서 ubus를 사용하기 위한 라이브러리

ubus - 명령줄 인터페이스

rpcd - RPC 서비스를 제공하고 권한 등을 관리

netifd - 네트워크 인터페이스 관리

procd - 시스템 및 프로세스 관리

#### RPC란?

RPC(Rmote Procedure Call)는 다른 프로세스나 시스템에서 제공하는 함수를 호출하는 것과 유사한 방식으로 요청과 응답을 처리하는 기술이다.

예를 들어 관리 프로그램이 네트워크 관리 서비스에 현재 연결 상태를 요청하면 네트워크 관리 서비스가 결과를 반환하는 구조이다.

반드시 외부 네트워크를 사용하는게 아니며 동일 장비 내부에서도 RPC가 사용된다.

## 마무리

지금까지 공부한 내용들을 실제 공유기 내부에서 어떻게 연결되는지 정리해보자.

다음과 같은 가상의 Linux 기반 공유기가 있다고 하자.

<table><thead><tr><th>항목</th><th>사양</th></tr></thead><tbody><tr><td>CPU</td><td>ARM Cortex-A53</td></tr><tr><td>Architecture</td><td>AArch64</td></tr><tr><td>Endianness</td><td>Little Endian</td></tr><tr><td>RAM</td><td>256MB</td></tr><tr><td>Flash</td><td>128MB</td></tr><tr><td>Bootloader</td><td>U-Boot</td></tr><tr><td>OS</td><td>Embedded Linux</td></tr><tr><td>Filesystem</td><td>SquashFS + OverlayFS</td></tr><tr><td>C Library</td><td>musl</td></tr><tr><td>Init System</td><td>procd</td></tr><tr><td>Web Server</td><td>uhttpd</td></tr><tr><td>IPC</td><td>ubus</td></tr></tbody></table>

위 공유기의 웹 관리 프로그램이 개발되고 공유기에서 실행되는 과정은 다음과 같다.

<img src="{{ '/assets/images/posts/2026-12-29-firmware-analysis-02/image-006.png' | relative_url }}" alt="image">
